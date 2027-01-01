// ── Strophen: weiterer Text unter derselben Melodie ─────────────────
// Jede Note mit Silbe (Strophe 1) ist ein «Platz»; e.verses[k] = Silbe der
// Strophe k+2 auf diesem Platz («-» am Ende = Wort geht weiter).
function gregVerseSlots(entries) {
  return (entries || []).filter(e => e && e.type === 'note' && ((e.syllable && String(e.syllable).trim() && !/^[*†+]$/.test(String(e.syllable).trim())) || e.vsSkip)); // vsSkip: Note ohne Silbe in einer Strophen-Kopie (bleibt Platz)
}
function gregVerseCount(entries) {
  const sl = gregVerseSlots(entries);
  let n = sl.reduce((m, e) => Math.max(m, Array.isArray(e.verses) ? e.verses.length : 0), 0);
  while (n > 0 && !sl.some(e => e.verses && e.verses[n - 1])) n--;
  return n;
}
// Strophentext (Eingabe) -> Silben je Platz. «-» trennt Silben selbst,
// «_» legt zwei Silben auf eine Note (Elision), «~» = Note ohne Silbe.
// «(e)» = verschluckter Vokal (Elision, Build 507): «ant(e) oríginem» → «an-», «t_e_ o-»: kursiv, ohne eigene Note, an der Silbe danach.
// known (Build 501): Trennung der Wörter in der 1. Strophe (gregVsKnown) – gleiche Wörter werden gleich getrennt («ad-o-ré-mus»)
function gregVerseParse(text, known) {
  const out = [];
  const LET = /[A-Za-zÀ-ÿǽǼæœÆŒ]/;
  // Wort mit «(e)»: ohne Klammern trennen, den Vokal danach in seiner Silbe wieder als «_e_» kennzeichnen
  const split = w => {
    const m = /\((\p{L}+)\)/u.exec(w); if (!m) return split0(w).map(t => ({ t }));
    const at = w.slice(0, m.index).replace(/-/g, '').length, to = at + m[1].length; let p = 0;
    return split0(w.replace(m[0], m[1])).map(t => {
      const a = at - p, b = to - p; p += t.length;
      if (a < 0 || a >= t.length) return { t };
      const e = Math.min(b, t.length), rest = t.slice(0, a) + t.slice(e);
      return { t: t.slice(0, a) + '_' + t.slice(a, e) + '_' + t.slice(e), el: NT_VS_VOK.test(rest) ? '' : /\p{L}/u.test(t.slice(e)) ? 'vor' : 'nach' };
    });
  };
  const split0 = w => {
    const auto = ntPtSyllabify(w), k = known && w.indexOf('-') < 0 ? known.get(gregVsNz(w)) : null;
    const core = w.replace(/[^\p{L}]+$/u, '');
    if (!k || k.length !== auto.length || k.reduce((a, b) => a + b, 0) !== core.length) return auto;
    let p = 0; return k.map((n, i) => { const x = i === k.length - 1 ? w.slice(p) : w.slice(p, p + n); p += n; return x; });
  };
  String(text || '').replace(/[\r\n]+/g, ' ').trim().split(/\s+/).filter(Boolean).forEach(w => {
    if (w === '~') { out.push({ t: '', cont: false, skip: true }); return; }
    if (!LET.test(w)) { // reines Satzzeichen (z.B. «–») an die vorige Silbe hängen
      if (out.length) out[out.length - 1].t += (/^[,.;:!?]/.test(w) ? '' : ' ') + w;
      return;
    }
    w.split('_').filter(Boolean).forEach((ww, wi) => {
      // «~» im Wort (memori~ále): Note ohne Silbe mitten im Wort – die Silbe davor führt mit «-» weiter
      const segs = ww.split('~'), lastTxt = segs.reduce((m, x, i) => x ? i : m, -1);
      segs.forEach((sg, si) => {
        if (si > 0) out.push({ t: '', cont: si < lastTxt, skip: true });
        if (!sg) return;
        const parts = LET.test(sg) ? split(sg) : [{ t: sg }];
        parts.forEach(({ t: p, el }, pi) => {
          if (wi > 0 && si === 0 && pi === 0 && out.length) { const l = out[out.length - 1]; l.t += ' ' + p; l.cont = parts.length > 1; l.elided = true; return; }
          out.push({ t: p, cont: pi < parts.length - 1 || si < lastTxt, el });
        });
      });
    });
  });
  // verschluckte Silben an die nächste (bzw. bei «(e)st» und am Schluss an die vorige) hängen; els = angehängte Silben davor
  const res = [];
  let wait = [];
  out.forEach((x, i) => {
    const prev = res[res.length - 1];
    if (x.el && !x.skip && (x.el === 'vor' || i === out.length - 1 || out[i + 1].skip) && prev && !prev.skip && !wait.length) { prev.t += (prev.cont ? '' : ' ') + x.t; prev.cont = x.cont; return; }
    if (x.el === 'nach' && i < out.length - 1 && !out[i + 1].skip) { wait.push(x); return; }
    if (wait.length) { x.els = wait.map(y => y.t); x.t = wait.map(y => y.t + (y.cont ? '' : ' ')).join('') + x.t; wait = []; }
    res.push(x);
  });
  return res;
}
const NT_VS_VOK = /[aeiouyáéíóúýàèìòùâêîôûëïäöüæœǽ]/i;
// Gespeicherte Silbe ↔ Eingabe: «t{<e>e</e>}» (GregoBase) und «t_e_» ↔ «t(e)»
const gregVsIn = x => String(x || '').replace(/_(\p{L}+)_/gu, '($1)');
// Note, deren einzige Silbe ein verschluckter Vokal ist (gedruckt mit eigener Note, z.B. Liber Usualis)
const gregVsElAlone = e => { const t = gregVsEl(e.syllable).replace(/[{}]/g, '').trim(); return /_\p{L}+_[^\p{L}\s]*$/u.test(t) && !/\s/.test(t) && !NT_VS_VOK.test(t.replace(/_\p{L}+_/gu, '')); };
// Vorschläge für überzählige Silben: Wortende auf Vokal (oder Vokal + m) vor Vokal oder h – [Anzeige, neuer Text]
function gregVsElCand(text) {
  const w = String(text || '').split(/(\s+)/), out = [], V = 'aeiouyáéíóúýæœǽ';
  for (let i = 0; i + 2 < w.length; i += 2) {
    const m = /[()_~]/.test(w[i]) ? null : new RegExp('^(.*?\\p{L})(ae|oe|[' + V + '])(m?)([^\\p{L}]*)$', 'iu').exec(w[i]);
    if (!m || /q$/i.test(m[1]) || !new RegExp('^h?[' + V + ']', 'i').test(w[i + 2])) continue;
    const n = m[1] + '(' + m[2] + m[3] + ')' + m[4], c = w.slice(); c[i] = n;
    out.push([n + ' ' + w[i + 2].replace(/[^\p{L}]+$/u, ''), c.join('')]);
  }
  return out;
}
// Noten der Vorlage, die für verschluckte Vokale im Text der 1. Strophe entfallen: Indizes in slots; null = Text passt nicht
function gregVsDrop(slots, parsed) {
  const nz = slots.map(e => gregVsNz(gregVsClean(e.syllable))), walk = f => {
    const d = []; let i = 0;
    parsed.forEach(x => { (x.els || []).forEach(t => { if (f(t, i)) d.push(i++); }); i++; });
    return i === slots.length ? d : null;
  };
  return walk((t, i) => nz[i] === gregVsNz(t)) || walk(() => false) || walk(() => true);
}
// Diese Noten aus der Vorlage entfernen, die Silbe kommt kursiv zur nächsten Note
function gregVsElMerge(ents) {
  const sl = gregVerseSlots(ents), weg = new Set();
  sl.forEach((e, i) => {
    const nx = sl[i + 1]; if (!nx || !gregVsElAlone(e)) return;
    const num = (/^\s*\d+\.\s*/.exec(e.syllable || '') || [''])[0];
    nx.syllable = num + gregVsEl(e.syllable).replace(/[{}]/g, '').slice(num.length).trim() + (gregVsCont(e) ? '' : ' ') + String(nx.syllable || '');
    nx.mappingIdx = e.mappingIdx; weg.add(e);
    for (let k = ents.indexOf(e) + 1; ents[k] && ents[k] !== nx && ents[k].type === 'note' && !String(ents[k].syllable || '').trim(); k++) weg.add(ents[k]);   // Melisma auf dem verschluckten Vokal
  });
  return weg;
}
// ── Kehrvers und 1. Strophe (Build 501, Wunsch Matthias, «Puer natus in Bethlehem») ──
const gregVsCont = e => e.wordEnd === false || (e.wordEnd === undefined && !!e.hyphen);
// Silbe der Vorlage als Eingabetext: ohne Strophennummer, ℟., {…} und Markup
const gregVsIsResp = x => !!x && (x.type === 'special' || x.type === 'textonly' || x.type === 'directive') && /^\s*(℟|R\/)\.?\s*$/.test(x.text || '');
function gregVsKnown(syls) {
  const m = new Map(); let w = [];
  const zu = () => { if (w.length > 1) m.set(gregVsNz(w.join('')), w.map(y => y.length)); w = []; };
  syls.forEach(x => { String(x.t || '').split(/\s+/).forEach((y, i) => { if (i) zu(); const t = y.replace(/[^\p{L}]/gu, ''); if (t) w.push(t); }); if (!x.cont) zu(); });   // «t_e_ o»: Wortgrenze in der Silbe
  return m;
}
const gregVsTplSyls = slots => slots.map(e => ({ t: gregVsClean(e.syllable), cont: gregVsCont(e), skip: !gregVsClean(e.syllable) }));
// Teil der Vorlage vor dem Kehrvers (ref.entry = erste Kehrvers-Note), ohne ℟ und Zeilenumbruch direkt davor
function gregVsVerseEnts(ents, ref) {
  const i = ref && ref.entry && !ref.after ? ents.indexOf(ref.entry) : -1;
  if (i < 0) return ents;
  let k = i; while (k > 0 && (ents[k - 1].type === 'linebreak' || gregVsIsResp(ents[k - 1]))) k--;
  return ents.slice(0, k);
}
// Kehrvers bestimmen: gewählt (vsRef an der ersten Kehrvers-Note), sonst erkannt am ℟ oder am gleichen Text aller Strophen nach einem Doppelstrich;
// ausserdem wie bisher ein Kehrvers nach der Vorlage (after). Liefert {entry, after, m: 'full'|'short', t} oder {entry: null}.
function gregVerseRef(ti) {
  const ents = ti.ents, slots = gregVerseSlots(ents), none = { entry: null, after: false, m: 'full', t: '' };
  if (!slots.length) return none;
  const kurz = e => { const v = (e.verses || []).filter(Boolean), b = gregVsNz(gregVsClean(e.syllable)), w = v.map(x => gregVsNz(gregVsClean(x))); return v.length && gregVsShortRow(b, gregVsCont(e), w, v) ? v[0] : ''; };
  const mk = (entry, after) => { const v = entry.vsRef || (kurz(entry) ? { m: 'short', t: kurz(entry).replace(/R\/\.?/g, '℟.').replace(/[{}]/g, '') } : {}); return { entry, after, m: v.m === 'short' ? 'short' : 'full', t: typeof v.t === 'string' ? v.t : '' }; };
  const st = slots.findIndex((e, i) => i > 0 && e.vsRef);
  if (st > 0) return mk(slots[st], false);
  if (slots[0].vsRef !== false) {
    // gleicher Wortlaut in allen Strophen (als Ganzes verglichen – die Silbentrennung darf abweichen)
    const nVs = gregVerseCount(ents), all = (i, f) => gregVsNz(slots.slice(i).map(e => gregVsClean(f(e))).join(''));
    const same = i => { for (let k = 0; k < nVs; k++) { const t = all(i, e => (e.verses || [])[k]); if (t && t !== all(i, e => e.syllable) && !kurz(slots[i])) return false; } return true; };
    for (let i = 1; i < slots.length; i++) {
      let k = ents.indexOf(slots[i]) - 1; while (k > 0 && (ents[k].type === 'linebreak' || ents[k].type === 'divisio')) k--;
      if ((NT_VS_RESP.test(slots[i].syllable || '') || gregVsIsResp(ents[k])) && same(i)) return mk(slots[i], false);
    }
    let d = -1; ents.forEach((e, i) => { if (e.type === 'divisio' && e.div === '::' && ents.slice(i + 1).some(x => slots.includes(x))) d = i; });
    if (d > 0) { const i = slots.findIndex(e => ents.indexOf(e) > d); if (i > 0 && (kurz(slots[i]) || slots.slice(i).every(e => Array.isArray(e.verses) && e.verses.some(Boolean))) && same(i)) return mk(slots[i], false); }
  }
  const tb = gregEntries.lastIndexOf(ents[ents.length - 1]), re = gregVerseAfterEnd(tb);
  if (re > tb) { const f = gregEntries.slice(tb + 1, re + 1).find(e => e.type === 'note' && gregVsClean(e.syllable)); if (f) return mk(f, true); }
  return none;
}
// Ende des Kehrverses nach der Vorlage (Index), sonst -1: wie der Stückanfang («Sal-ve.») oder mit ℟ eingeleitet
function gregVerseAfterEnd(tb) {
  let re = gregVerseRefrainEnd(tb);
  while (gregEntries[tb + 1] && gregEntries[tb + 1].vsShort) tb++;
  if (re < 0) { const f = gregEntries[tb + 1], tx = f && !f.vsCopy ? (f.type === 'note' ? f.syllable : f.text) : ''; if (f && /^\s*(℟|R\/\.?|<sp>R\/<\/sp>)/.test(tx || '')) { let j = tb + 1; while (j < gregEntries.length && !gregEntries[j].vsCopy) { if (gregEntries[j].type === 'divisio' && gregEntries[j].div === '::') break; re = j; j++; } } }
  return re;
}
// Noten des Kehrverses (mit Silbe)
function gregVsRefSlots(ti, ref) {
  if (!ref || !ref.entry) return [];
  if (!ref.after) { const sl = gregVerseSlots(ti.ents); return sl.slice(sl.indexOf(ref.entry)); }
  const tb = gregEntries.lastIndexOf(ti.ents[ti.ents.length - 1]);
  return gregVerseSlots(gregEntries.slice(tb + 1, gregVerseAfterEnd(tb) + 1));
}
// Kurzform-Vorschlag: die ersten zwei Wörter («℟. In cordis.»)
function gregVsShortText(syls, resp) {
  const w = []; let cur = '';
  syls.forEach(x => { cur += String(x.t || '').replace(/_/g, ''); if (!x.cont) { if (cur) w.push(cur); cur = ''; } }); if (cur) w.push(cur);
  const t = w.slice(0, 2).join(' ').replace(/[^\p{L}]+$/u, '');
  return t ? (resp ? '℟. ' : '') + t + '.' : '';
}
// Strophentext, der den Kehrvers am Ende mitbringt (eingefügt oder ältere Datei): Kehrvers abschneiden
function gregVsStripRef(text, nVerse, refSyls, known) {
  if (!refSyls.length) return text;
  const p = gregVerseParse(text, known);
  if (p.length !== nVerse + refSyls.length || !refSyls.every((x, i) => gregVsNz(gregVsClean(p[nVerse + i].t)) === gregVsNz(x.t))) return text;
  return gregSylsToText(p.slice(0, nVerse));
}

// Gespeicherte Strophe k -> Eingabetext (Silbentrennung nur, wo die automatische abweicht)
const gregVsJoin = p => p.reduce((o, x, i) => i ? o + (x === '~' || p[i - 1] === '~' ? '' : '-') + x : x, '');
function gregVerseText(entries, k) {
  const sl = gregVerseSlots(entries);
  return gregSylsToText(sl.map(e => { const v = (e.verses && e.verses[k]) || ''; return { t: v.replace(/-$/, '').replace(NT_VS_NUM, '').trim(), cont: /-$/.test(v) }; }));
}
function gregVerseApply(entries, k, parsed) {
  const sl = gregVerseSlots(entries);
  sl.forEach((e, i) => {
    if (!Array.isArray(e.verses)) e.verses = [];
    while (e.verses.length <= k) e.verses.push('');
    let v = '';
    if (i === sl.length - 1 && parsed.length > sl.length) v = parsed.slice(i).map(x => x.t).join(' '); // Überzählige an die letzte Note
    else if (parsed[i]) v = parsed[i].t + (parsed[i].cont && parsed[i].t ? '-' : '');
    e.verses[k] = v;
  });
}
function gregVerseRemove(entries, k) {
  (entries || []).forEach(e => { if (Array.isArray(e.verses)) { e.verses.splice(k, 1); if (!e.verses.some(Boolean)) delete e.verses; } });
}
// Silben [{t, cont}] -> Eingabetext (Trennung nur, wo die automatische abweicht)
function gregSylsToText(syls) {
  const words = []; let cur = null;
  syls.forEach(s => {
    let v = gregVsIn(gregVsEl(s.t)).replace(/[{}]/g, '').trim();
    if (!v) { if (cur) { cur.push('~'); return; } words.push(['~']); return; }
    if (!cur) cur = [];
    for (let m; (m = /^(\S*\(\p{L}+\)[^\s\p{L}]*)\s+(.*)$/u.exec(v));) { cur.push(m[1]); words.push(cur); cur = []; v = m[2]; }   // «t(e) o»: Wortende nach dem verschluckten Vokal
    cur.push(v.replace(/\s+(?=\S*[A-Za-zÀ-ÿǽæœ])/g, '_'));
    if (!s.cont) { words.push(cur); cur = null; }
  });
  if (cur) words.push(cur);
  return words.map(p => {
    if (p.length === 1) return p[0];
    const j = p.join(''), q = x => x.replace(/[()]/g, '');
    if (/[_~]/.test(j)) return gregVsJoin(p);
    const a = ntPtSyllabify(q(j));
    return (a.length === p.length && a.every((x, i) => x === q(p[i]))) ? j : gregVsJoin(p);
  }).join(' ');
}
// Vorlage-Strophe bestimmen: 1. aktuelle Markierung, 2. gespeicherte Vorlage (e.vsTpl),
// 3. erkannter Strophenbeginn «1.», 4. ganzes Stück. Liefert Indexbereich a..b.
// Ende der Strophe, die bei Index a beginnt: nächster Doppelstrich. Steht die Strophennummer als eigener Eintrag («1.») und gleich danach
// ein Doppelstrich (Nummer | Strophe), gehört dieser zum Strophenanfang und zählt nicht als Strophenende.
function gregVerseStanzaEnd(a) {
  const all = gregEntries; let j = a;
  if (all[a] && all[a].type !== 'note') {
    let k = a + 1; while (k < all.length && (all[k].vsCopy || all[k].type === 'linebreak')) k++;
    if (k < all.length && all[k].type === 'divisio' && all[k].div === '::') j = k + 1;
  }
  for (let i = j; i < all.length; i++) if (!all[i].vsCopy && all[i].type === 'divisio' && all[i].div === '::') return i;
  for (let i = all.length - 1; i >= 0; i--) if (!all[i].vsCopy) return i;
  return -1;
}
// Kehrvers = Anfang des Stücks (gleiche Silben und Töne wie die ersten Noten, z.B. «Sal-ve.» nach jeder Strophe von «Salve Mater»):
// Index der letzten Note des Kehrverses, der direkt nach Index b folgt, sonst -1.
function gregVerseRefrainEnd(b) {
  const all = gregEntries, nz = x => String(x || '').replace(/<[^>]*>/g, '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  const key = e => nz(e.syllable) + '|' + (e.pitches || []).join('');
  const head = []; for (let i = 0; i < all.length && head.length < 40; i++) { const e = all[i]; if (e.vsCopy) continue; if (e.type === 'note' && nz(e.syllable)) head.push(key(e)); else if (e.type === 'divisio' && e.div === '::') break; }
  const seg = []; let last = -1;
  for (let i = b + 1; i < all.length; i++) { const e = all[i]; if (e.vsCopy) break; if (e.type === 'linebreak' || e.vsShort) continue; if (e.type === 'divisio' && e.div === '::') break; if (e.type === 'note') { seg.push(key(e)); last = i } else if (e.type !== 'special') return -1 }
  if (!seg.length || seg.length > head.length) return -1;
  return seg.every((k, i) => k === head[i]) ? last : -1;
}
function gregVerseTemplate() {
  const all = gregEntries;
  const lastNon = () => { for (let i = all.length - 1; i >= 0; i--) if (!all[i].vsCopy) return i; return -1; };
  const endFrom = a => gregVerseStanzaEnd(a) ;
  const sel = (typeof gregBlockIdx === 'function' ? gregBlockIdx() : []).filter(i => !all[i].vsCopy);
  // endet die Vorlage mit dem Kehrvers (Stück-Anfang nach dem Strophenende), wird dieser abgeschnitten
  const trim = (a, b) => { const se = gregVerseStanzaEnd(a); return (se > a && se < b && gregVerseRefrainEnd(se) >= b) ? se : b; };
  // beginnt die Vorlage direkt nach «1.» + Doppelstrich, gehört die Strophennummer zur Vorlage (dann bekommen die weiteren Strophen auch Nummern)
  const lead = a => {
    let k = a - 1; while (k >= 0 && all[k].type === 'linebreak') k--;
    if (k >= 1 && all[k].type === 'divisio' && all[k].div === '::') { const m = all[k - 1]; if (m && !m.vsCopy && (m.type === 'directive' || m.type === 'special' || m.type === 'textonly') && /^\s*1\.?\s*$/.test(m.text || '')) return k - 1; }
    return a;
  };
  if (sel.length > 1) return { a: lead(sel[0]), b: trim(sel[0], sel[sel.length - 1]), src: 'markierter Bereich' };
  const fl = []; all.forEach((e, i) => { if (e.vsTpl && !e.vsCopy) fl.push(i); });
  if (fl.length) return { a: lead(fl[0]), b: trim(fl[0], fl[fl.length - 1]), src: 'gespeicherte Vorlage' };
  for (let i = 0; i < all.length; i++) {
    const e = all[i]; if (e.vsCopy) continue;
    const isNum = (e.type === 'note' && NT_VS_NUM.test(e.syllable || '') && /^\s*1\./.test(e.syllable)) || ((e.type === 'directive' || e.type === 'special' || e.type === 'textonly') && /^\s*1\.?\s*$/.test(e.text || ''));
    if (isNum) return { a: i, b: endFrom(i), src: 'erkannt am «1.»' };
  }
  // keine «1.», aber eine «2.»: Vorlage = alles bis zum Doppelstrich davor
  const m2 = gregVerseMarkerIdx(2, 0);
  if (m2 > 0) {
    let b = m2 - 1; while (b > 0 && all[b].type === 'linebreak') b--;
    return { a: 0, b, src: 'erkannt vor «2.»' };
  }
  return { a: 0, b: lastNon(), src: 'ganzes Stück' };
}
function gregVerseTplInfo(t) {
  const ents = gregEntries.slice(t.a, t.b + 1).filter(e => !e.vsCopy && !e.vsShort);
  const first = ents[0];
  const numKind = first && first.type !== 'note' && /^\s*\d+\.?\s*$/.test(first.text || '') ? 'dir'
    : (gregVerseSlots(ents)[0] && NT_VS_NUM.test(gregVerseSlots(ents)[0].syllable) ? 'syl' : '');
  let own = false; // true: Nummern bestimmt der Schalter «Strophen nummerieren» (nicht die Vorlage selbst)
  const s0 = gregVerseSlots(ents)[0];
  let nk = numKind;
  if (!nk && s0) {
    own = true;
    if (s0.vsNum === true) nk = 'syl';
    else if (s0.vsNum === false) nk = '';
    // sonst: Nummern stehen schon in den Strophen (Text untereinander: e.verses; eigene Noten: «2.»-Einträge) – beibehalten
    else if ((s0.verses || []).some(v => NT_VS_NUM.test(v || '')) || gregEntries.some(e => e.vsCopy && e.type !== 'note' && /^\s*\d+\.\s*$/.test(e.text || ''))) nk = 'syl';
  }
  return { ents, numKind: nk, numOwn: own, a: t.a, b: t.b };
}
function gregVsNrSet(on) { gregHdrExtra = String(gregHdrExtra || '').split('\n').filter(l => l.trim() && !/^\s*notator-verse-numbers:/i.test(l)).concat(on ? [] : ['notator-verse-numbers: off;']).join('\n'); }
const gregVsStripNum = s => String(s || '').replace(NT_VS_NUM, '');
// Index des Strophenbeginns «n.» (Silbe «n. Text» oder eigenes Zeichen «n.») ab Index from
function gregVerseMarkerIdx(n, from) {
  const re = new RegExp('^\\s*' + n + '\\.');
  for (let i = from || 0; i < gregEntries.length; i++) {
    const e = gregEntries[i]; if (e.vsCopy) continue;
    if (e.type === 'note' && re.test(e.syllable || '')) return i;
    if ((e.type === 'directive' || e.type === 'special' || e.type === 'textonly') && new RegExp('^\\s*' + n + '\\.?\\s*$').test(e.text || '')) return i;
  }
  return -1;
}
// Von Hand angelegte Strophen («2. …», «3. …») nach der Vorlage finden: [{k, a, b}]
function gregVerseManualFind(tplEnd) {
  const out = []; let from = tplEnd + 1, prevEnd = tplEnd;
  for (let n = 2; n < 40; n++) {
    const m = gregVerseMarkerIdx(n, from); if (m < 0) break;
    let a = m; if (a > 0 && gregEntries[a - 1].type === 'linebreak') a--;
    const b = gregVerseStanzaEnd(m);
    // Kehrvers (Noten) zwischen dem vorigen Strophenende und der Nummer: wird mit entfernt (einmal bleibt er nach den Strophen stehen)
    let ra = a;
    const mid = gregEntries.slice(prevEnd + 1, a);
    if (mid.some(e => e.type === 'note') && !mid.some(e => e.type === 'divisio' && e.div === '::')) ra = prevEnd + 1;
    out.push({ k: n - 2, a, b, ra }); from = b + 1; prevEnd = b;
  }
  return out;
}
function gregVerseRangeText(a, b) {
  const sl = gregVerseSlots(gregEntries.slice(a, b + 1));
  return gregSylsToText(sl.map((e, i) => ({ t: (i === 0 ? gregVsStripNum(e.syllable) : String(e.syllable || '')).replace(/-$/, ''), cont: e.wordEnd === false || (e.wordEnd === undefined && !!e.hyphen) })));
}
// Strophe k aus vorhandenen Noten übernehmen: Bereich im Notenbild wählen
function gregVerseStrophePick(k) {
  if (window._gregVsSave) window._gregVsSave();
  closeModal();
  if (_gregEditingEntryIdx != null) gregCloseEditForm();
  gregSelectedIndices.clear();
  window._gregVsPickK = k; window._gregBlockPick = false; window._gregBlockRange = 1;
  gregUpdateBulkToolbar(); gregBlockSync(); gregRefreshListNoRender();
}
function gregVerseOwnTexts(entries) {
  const by = {};
  (entries || []).forEach(e => { if (e && e.vsCopy && !e.vsTail) (by[e.vsCopy] = by[e.vsCopy] || []).push(e); });
  return Object.keys(by).map(Number).sort((a, b) => a - b).map(n => gregSylsToText(gregVerseSlots(by[n]).map((e, i) => ({ t: (i === 0 ? gregVsStripNum(e.syllable) : String(e.syllable || '')).replace(/-$/, ''), cont: e.wordEnd === false || (e.wordEnd === undefined && !!e.hyphen) }))));
}
// Kopien der Vorlage-Strophe direkt nach der Vorlage einfügen (Vorlage = e.vsTpl)
function gregVerseOwnApply(drafts, numKind, ref, known, nl) {
  let a = -1, b = -1; gregEntries.forEach((e, i) => { if (e.vsTpl) { if (a < 0) a = i; b = i; } });
  if (a < 0) { a = 0; b = gregEntries.length - 1; }
  // Vorlage ohne ihren Doppelstrich am Schluss: er gehört dazu, sonst stünden die Strophen ohne Trennung nacheinander (Build 535)
  const strich = e => !!e && e.type === 'divisio' && e.div === '::';
  if (!gregEntries.slice(a, b + 1).reverse().filter(e => e.type !== 'linebreak' && e.type !== 'comment').slice(0, 1).some(strich) && strich(gregEntries[b + 1]) && !gregEntries[b + 1].vsCopy) { b++; gregEntries[b].vsTpl = true; }
  const base = gregEntries.slice(a, b + 1);
  const short = !!(ref && ref.entry && ref.m === 'short'), nV = gregVsVerseEnts(base, ref).length;   // Kehrvers in der Vorlage: Kopie ab nV
  // Kehrvers-Hinweis direkt nach der Vorlage (z.B. «℟. Roráte.»): kommt nach jeder Strophe wieder
  const RESP = /^\s*(℟|R\/\.?|<sp>R\/<\/sp>)/;
  let tail = [], tEnd = b;
  {
    const f = gregEntries[b + 1];
    const txt = f ? (f.type === 'note' ? f.syllable : f.text) : '';
    if (f && !f.vsCopy && RESP.test(txt || '')) {
      let j = b + 1;
      while (j < gregEntries.length && !gregEntries[j].vsCopy) { tEnd = j; if (gregEntries[j].type === 'divisio' && gregEntries[j].div === '::') break; j++; }
      tail = gregEntries.slice(b + 1, tEnd + 1);
    }
  }
  if (!tail.length) { // Kehrvers ohne ℟-Zeichen: gleiche Silben/Töne wie der Anfang des Stücks (z.B. «Sal-ve.»)
    const re = gregVerseRefrainEnd(b);
    if (re > b) { tEnd = re; tail = gregEntries.slice(b + 1, re + 1); }
  }
  if (short) tail = [];
  let at = tEnd + 1;
  drafts.forEach((d, k) => {
    const n = k + 2, parsed = gregVerseParse(d, known);
    const off = gregEntries.reduce((m, e) => Math.max(m, typeof e.mappingIdx === 'number' ? e.mappingIdx : -1), -1) + 1;
    const cp = (e, isRef) => { const c = JSON.parse(JSON.stringify(e)); if (typeof c.mappingIdx === 'number') c.mappingIdx += off; delete c.verses; delete c.vsTpl; delete c.vsRef; delete c.vsLb; delete c.vsOwn; delete c.vsNl; delete c.vsShr; if (!isRef) delete c.vsSkip; c.vsCopy = n; if (isRef) c.vsTail = true; return c; };
    const copy = base.slice(0, nV).filter(e => e.type !== 'comment' && !e.vsShort).map(e => cp(e, false));
    const slots = gregVerseSlots(copy);
    slots.forEach((e, i) => {
      const v = (i === slots.length - 1 && parsed.length > slots.length) ? { t: parsed.slice(i).map(x => x.t).join(' '), cont: false } : parsed[i];
      e.syllable = (i === 0 && numKind === 'syl' ? n + '. ' : '') + (v ? v.t : '');
      if (v && v.skip && !v.t && !(i === 0 && numKind === 'syl')) e.vsSkip = true; else delete e.vsSkip;
      const cont = !!(v && v.cont && (v.t || v.skip));
      e.hyphen = cont && !!v.t; e.wordEnd = !cont; e.italic = false;
      for (let j = copy.indexOf(e) + 1; j < copy.length && copy[j].type === 'note' && !String(copy[j].syllable || '').trim(); j++) copy[j].wordEnd = false;
    });
    if (numKind === 'dir') copy[0].text = n + '.';
    if (short) copy.splice(gregVsShortAt(copy, copy.map(e => e.type).lastIndexOf('note') + 1), 0, { type: 'textonly', text: gregVsShortOut(ref.t), vsCopy: n, vsTail: true });
    else base.slice(nV).filter(e => e.type !== 'comment' && !e.vsShort).forEach(e => copy.push(cp(e, true)));
    const ins = [];
    const prev = gregEntries[at - 1];
    if (!nl && short && prev && prev.type === 'textonly' && prev.vsTail) ins.push({ type: 'divisio', div: '::', vsCopy: prev.vsCopy, vsTail: true });   // «℟. In cordis. ‖ 3. Per …» (Build 510)
    if (nl && prev && prev.type !== 'linebreak') ins.push({ type: 'linebreak', vsCopy: n });
    if (!numKind) ins.push({ type: 'directive', text: n + '.', vsCopy: n });
    ins.push(...copy);
    if (tail.length) {
      const off2 = off + 100000;
      tail.filter(e => e.type !== 'comment').forEach(e => { const c = JSON.parse(JSON.stringify(e)); if (typeof c.mappingIdx === 'number') c.mappingIdx += off2; delete c.verses; delete c.vsTpl; delete c.vsRef; delete c.vsLb; delete c.vsOwn; delete c.vsNl; delete c.vsShr; c.vsCopy = n; c.vsTail = true; ins.push(c); });
    }
    gregEntries.splice(at, 0, ...ins);
    at += ins.length;
  });
}
const gregVsShortOut = t => gregVerseEsc(t).replace(/℟\.?/g, 'R/.').replace(/℣\.?/g, 'V/.');
function gregVerseTplPick() {
  if (window._gregVsSave) window._gregVsSave();
  closeModal();
  if (_gregEditingEntryIdx != null) gregCloseEditForm();
  gregSelectedIndices.clear();
  window._gregVsPick = true; window._gregBlockPick = false; window._gregBlockRange = 1;
  gregUpdateBulkToolbar(); gregBlockSync(); gregRefreshListNoRender();
}
// Veraltete Markierungen aus früheren Läufen entfernen: eine «Kopie» (vsCopy) ohne eigene Noten ist keine echte Strophen-Kopie,
// sondern Rest einer Markierung (z.B. nur «2.» + Doppelstrich) – sie würde im Notenbild ausgeblendet und den Assistenten verwirren.
function gregVerseSanitize() {
  const by = {}; gregEntries.forEach(e => { if (e.vsCopy) (by[e.vsCopy] = by[e.vsCopy] || []).push(e); });
  let fixed = 0;
  Object.keys(by).forEach(n => { if (!by[n].some(e => e.type === 'note')) by[n].forEach(e => { delete e.vsCopy; delete e.vsTail; fixed++; }); });
  return fixed;
}
// GregoBase setzt die Nummer der nächsten Strophe unter den Doppelstrich («2.(::) Quae», Vexilla Regis): In der Liste steht sie dann vor ihm und galt als Anfang
// einer Strophe, die erst beim übernächsten Strich endete – samt der nächsten Nummer. Hier kommt der Strich (mit Umbruch) vor die Nummer, wie ihn der Export
// ohnehin schreibt (Build 535). Nur wenn eine «2.» oder höhere so steht; Strophen-Kopien bleiben unberührt.
function gregVerseNrOrder() {
  const all = gregEntries, nr = e => e && !e.vsCopy && !e.vsTpl && ['directive', 'special', 'textonly'].includes(e.type) ? +(/^\s*(\d+)\.?\s*$/.exec(e.text || '') || [])[1] || 0 : 0;
  const fund = []; let note = false;
  for (let i = 0; i < all.length; i++) {
    if (all[i].type === 'note') note = true;
    if (!note || !nr(all[i])) continue;
    let j = i + 1; while (j < all.length && all[j].type === 'linebreak') j++;
    if (!all[j] || all[j].type !== 'divisio' || all[j].div !== '::' || all[j].vsCopy || all[j].vsTpl) continue;
    let k = j + 1; while (k < all.length && all[k].type === 'linebreak') k++;
    if (all[k] && all[k].type === 'note' && !all[k].vsCopy) fund.push([i, j, k, nr(all[i])]);
  }
  if (!fund.some(x => x[3] > 1)) return 0;
  fund.reverse().forEach(([i, j, k]) => {
    const t = all.slice(i, k), d = all[j]; if (d.glueToPrevSpecial) d.glueToPrevSpecial = false;
    all.splice(i, k - i, d, ...t.filter(e => e.type === 'linebreak').slice(0, 1), t[0]);
  });
  return fund.length;
}
function gregVersesShow(alsStrophen) {
  if (window._ntTab !== 'greg') switchTab('greg');
  if (!alsStrophen && !window._gregVsState && window._gregVsPickK == null && gregBlockIdx().length < 2 && gregAntAuto()) { gregAntShow(); return; }   // Antiphon mit Versen (172-…, Build 532)
  if (gregVerseSanitize() + gregVerseNrOrder()) { gregRefreshList(); gregBlockSync(); }
  // Zustand nach einer Auswahl im Notenbild (Vorlage bzw. Strophe aus Noten) wiederherstellen
  const st = window._gregVsState || null; window._gregVsState = null;
  const pickK = window._gregVsPickK; window._gregVsPickK = null;
  let pickRange = null;
  if (pickK != null) { const ids = gregBlockIdx(); if (ids.length) pickRange = [ids[0], ids[ids.length - 1]]; gregSelectedIndices.clear(); gregBlockSync(); }
  const tpl = st && st.tpl && pickK != null ? st.tpl : gregVerseTemplate();
  const ti = gregVerseTplInfo(tpl);
  const slotsAll = gregVerseSlots(ti.ents); let slots = slotsAll;   // slots: ohne Noten für verschluckte Vokale (Build 507)
  if (!slots.length) { gregGst('Zuerst die Melodie mit dem Text der 1. Strophe erfassen.'); return; }
  const own0 = gregEntries.some(e => e.vsCopy);
  const ref = (st && st.ref && (!st.ref.entry || gregEntries.includes(st.ref.entry))) ? st.ref : gregVerseRef(ti);   // Kehrvers (Build 501)
  let syl1 = gregVsTplSyls(slots), known = gregVsKnown(syl1);   // Silben der 1. Strophe samt Kehrvers
  const nV = () => ref.entry && !ref.after ? slots.indexOf(ref.entry) : slots.length;   // Noten der Strophe ohne Kehrvers
  let drop = [];
  const passt = t => { const p = gregVerseParse(t), d = gregVsDrop(slotsAll, p); if (d) { drop = d.map(i => slotsAll[i]); slots = slotsAll.filter(e => !drop.includes(e)); syl1 = p; known = gregVsKnown(p); } return d ? p : null; };
  const strip = t => gregVsStripRef(t, nV(), syl1.slice(nV()), known);
  let draft1 = gregSylsToText(syl1);
  const draft1Orig = draft1;
  passt(draft1);
  let mode = own0 ? 'own' : 'stack';
  let drafts = own0 ? gregVerseOwnTexts(gregEntries).map(strip) : [];
  let manual = {}; // k -> [a, b]: Strophe k steht schon als eigene Noten im Stück
  if (!own0) {
    const vE = gregVsVerseEnts(ti.ents, ref), n0 = gregVerseCount(vE); for (let k = 0; k < n0; k++) drafts.push(gregVsStripNum(gregVerseText(vE, k)));
    if (!n0) {
      const mf = gregVerseManualFind(tpl.b);
      if (mf.length) { mode = 'own'; drafts = mf.map(m => strip(gregVerseRangeText(m.a, m.b))); mf.forEach(m => { manual[m.k] = [m.a, m.b, m.ra]; }); }
    }
  }
  if (st && st.draft1 != null) draft1 = st.draft1;
  if (st) { drafts = st.drafts; mode = st.mode; manual = st.manual || {}; }
  if (pickK != null && pickRange) {
    while (drafts.length <= pickK) drafts.push('');
    drafts[pickK] = strip(gregVerseRangeText(pickRange[0], pickRange[1]));
    manual[pickK] = pickRange;
  }
  if (!ti.numKind && Object.keys(manual).some(k => gregVerseSlots(gregEntries.slice(manual[k][0], manual[k][1] + 1)).some((e, i) => i === 0 && NT_VS_NUM.test(e.syllable)) || /^\s*\d+\.?\s*$/.test((gregEntries.slice(manual[k][0], manual[k][1] + 1).find(e => e.type !== 'linebreak') || {}).text || ''))) ti.numKind = 'syl';
  if (!drafts.length) drafts.push('');
  window._gregVsSave = () => { window._gregVsState = { drafts: drafts.slice(), mode, manual, tpl, ref, draft1, nl: ti.nl }; };
  const multi = window._gregMultiSection && gregSections.length > 1;
  showModal('📜 Strophen' + (multi ? ' – Abschnitt ' + (gregActiveIdx + 1) : ''), '', []);
  const body = document.getElementById('modal-body');
  const card = 'border:1px solid #c8bfa0;border-radius:4px;padding:6px;margin-bottom:8px';
  body.innerHTML =
    '<div style="' + card + ';background:#fffdf6"><div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;flex-wrap:wrap"><b style="font-size:13px">Strophe 1</b>' +
    '<span id="vs1-stat" style="font-size:11px;flex:1;min-width:150px"></span>' +
    '<button class="b" id="vs-tpl" style="font-size:11px;padding:2px 7px" title="Im Notenbild erste und letzte Note der Vorlage-Strophe antippen">▭ Vorlage wählen …</button></div>' +
    '<textarea id="vs1-txt" autocapitalize="off" autocorrect="off" spellcheck="false" style="width:100%;box-sizing:border-box;font-size:14px;font-family:inherit;overflow:hidden;resize:none"></textarea>' +
    '<div style="font-size:11px;color:var(--ink2)">Vorlage für alle Strophen (' + ntEscAttr(tpl.src) + ', ' + slotsAll.length + ' Noten mit Silbe). Text und Silbentrennung lassen sich hier ändern.</div></div>' +
    '<div id="vs-ref" style="font-size:12px;margin-bottom:6px;padding:5px 7px;background:#f3eedd;border-radius:4px"></div>' +
    '<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;margin-bottom:6px;padding:4px 6px;background:#f3eedd;border-radius:4px">' +
    '<label><input type="radio" name="vs-mode" value="stack"' + (mode === 'stack' ? ' checked' : '') + '> Text untereinander (gleiche Noten)</label>' +
    '<label><input type="radio" name="vs-mode" value="own"' + (mode === 'own' ? ' checked' : '') + '> eigene Noten je Strophe</label>' +
    '<label style="flex-basis:100%"><input type="checkbox" id="vs-num"> Strophen nummerieren (2., 3., …)</label>' +
    '<label id="vs-nl-l" style="flex-basis:100%" title="Aus: die Strophen folgen fortlaufend aufeinander"><input type="checkbox" id="vs-nl"> Jede Strophe auf neuer Zeile beginnen</label>' +
    '<label id="vs-nr-l" style="flex-basis:100%" title="Bei vielen Strophen findet man die eigene Zeile nach dem Umbruch leichter"><input type="checkbox" id="vs-nr"> Strophennummern am Anfang jeder Notenzeile wiederholen</label></div>' +
    '<div id="vs-intro" style="font-size:12px;line-height:1.45;margin-bottom:6px"></div>' +
    '<div style="font-size:11px;color:var(--ink2);margin-bottom:8px;line-height:1.4"><b>-</b> legt die Silbentrennung fest (Glo-ri-a) · <b>( )</b> verschluckter Vokal ohne eigene Note, kursiv (Patr(e) et) · <b>_</b> legt zwei Silben auf eine Note (tu_in) · <b>~</b> lässt eine Note ohne Silbe (auch im Wort: memori~ále) · Note unten antippen setzt/entfernt ~</div>' +
    '<div id="vs-list"></div>' +
    '<button class="b" id="vs-add" style="font-size:12px;margin-top:6px">+ Strophe hinzufügen</button>' +
    (!own0 && gregAntMoeglich() ? ' <button class="b" id="vs-ant" style="font-size:12px;margin-top:6px" title="Kehrvers zuerst, danach verschieden lange Verse (z.B. Psalmverse)">Antiphon mit Versen …</button>' : '');
  if (document.getElementById('vs-ant')) document.getElementById('vs-ant').onclick = () => { closeModal(); gregAntShow(); };
  document.getElementById('vs-tpl').onclick = gregVerseTplPick;
  { const cb = document.getElementById('vs-num'); cb.checked = !!ti.numKind; if (!ti.numOwn) { cb.disabled = true; cb.title = 'Die Vorlage trägt selbst eine Strophennummer'; } else cb.onchange = () => { ti.numKind = cb.checked ? 'syl' : ''; }; }
  // Strophen, die schon mit eigenen Noten im Stück stehen und alle auf neuer Zeile beginnen, behalten das (Build 535)
  ti.nl = st && st.nl != null ? st.nl : !!slotsAll[0].vsNl || (mode === 'own' && !own0 && Object.keys(manual).length > 0 && Object.keys(manual).every(k => gregEntries[manual[k][0]] && gregEntries[manual[k][0]].type === 'linebreak'));
  { const cb = document.getElementById('vs-nl'); cb.checked = ti.nl; cb.onchange = () => { ti.nl = cb.checked; intro(); }; }
  ti.nr = st && st.nr != null ? st.nr : gregVsNrOn(gregHdrExtra);
  { const cb = document.getElementById('vs-nr'); cb.checked = ti.nr; cb.onchange = () => { ti.nr = cb.checked; }; }
  const intro = () => {
    document.getElementById('vs-nr-l').style.display = mode === 'own' ? 'none' : '';
    document.getElementById('vs-nl-l').style.display = mode === 'own' ? '' : 'none';
    document.getElementById('vs-intro').innerHTML = mode === 'stack'
      ? 'Weitere Strophen stehen als Textzeilen unter den Noten der Vorlage. Text der Strophe eingeben' + (ref.entry ? ' (ohne Kehrvers)' : '') + ' – Notator verteilt die Silben auf die <b>' + nV() + ' Noten mit Silbe</b>' + (ti.numKind ? ' (Strophennummer wird ergänzt)' : '') + '.'
      : 'Jede Strophe bekommt eine eigene Kopie der Vorlage-Melodie, ' + (ti.nl ? 'jeweils auf neuer Zeile' : 'fortlaufend nacheinander') + '. Der Text' + (ref.entry ? ' (ohne Kehrvers)' : '') + ' wird auf die <b>' + nV() + ' Noten mit Silbe</b> verteilt; die Noten lassen sich danach einzeln anpassen.';
  };
  document.querySelectorAll('input[name="vs-mode"]').forEach(r => r.onchange = () => { mode = r.value; intro(); });
  intro();
  const list = document.getElementById('vs-list');
  // Strophe 1: ganzer Text, änderbar; Zeichen passen auf die Noten der Vorlage
  const ta1 = document.getElementById('vs1-txt');
  const grow = t => { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 4) + 'px'; };
  const mel = () => syl1.map(x => x.t || '~');
  const read1 = () => {
    const st1 = document.getElementById('vs1-stat'), okP = passt(ta1.value), p = okP || gregVerseParse(ta1.value); draft1 = ta1.value;
    st1.style.color = okP ? '#3d6b35' : '#c0392b';
    st1.textContent = okP ? '✓ ' + p.length + ' Silben passen' + (drop.length ? ' – ' + (drop.length > 1 ? drop.length + ' Noten' : 'die Note') + ' auf ' + drop.map(e => '«' + gregVsIn(gregVsClean(e.syllable)).replace(/[()]/g, '') + '»').join(', ') + ' (verschluckter Vokal) entfällt' : '')
      : '⚠ ' + p.length + ' Silben für ' + slotsAll.length + ' Noten – bitte anpassen';
    return !!okP;
  };
  // überzählige Silbe: Elision zum Antippen vorschlagen
  const elBtns = (st, text, fn) => gregVsElCand(text).slice(0, 5).forEach((c, i) => {
    if (!i) st.append(' · verschluckter Vokal? ');
    const b = document.createElement('button'); b.className = 'b vs-el'; b.textContent = c[0]; b.title = 'Vokal nicht singen: kursiv, ohne eigene Note'; b.style.cssText = 'font-size:11px;padding:1px 6px;margin:1px 3px 1px 0'; b.onclick = () => fn(c[1]); st.append(b);
  });
  // Haben die anderen Strophen einheitlich weniger Silben, hat wohl die 1. Strophe eine überzählige
  const hint1 = () => {
    const st1 = document.getElementById('vs1-stat'), M = nV(), ns = drafts.filter(d => d.trim()).map(d => gregVerseParse(strip(d), known).length), less = ns.filter(n => n < M && M - n <= 2);
    st1.querySelectorAll('.vs-h1').forEach(x => x.remove());
    if (!ns.length || less.length * 2 <= ns.length || !gregVsElCand(ta1.value).length || !/✓/.test(st1.textContent)) return;
    const sp = document.createElement('span'); sp.className = 'vs-h1'; sp.style.color = '#8a5a00'; sp.append(' – die meisten anderen Strophen haben weniger'); st1.append(sp);
    elBtns(sp, ta1.value, t => { ta1.value = t; ta1.oninput(); });
  };
  // Kehrvers: Beginn wählen (Satzteile der Vorlage), ausschreiben oder Kurzform
  const phraseStarts = () => slots.map((e, i) => i).filter(i => {
    if (!i) return false;
    let k = ti.ents.indexOf(slots[i]) - 1; while (k > 0 && gregVsIsResp(ti.ents[k])) k--;
    return slots[i] === ref.entry || ['divisio', 'linebreak'].includes((ti.ents[k] || {}).type) || NT_VS_RESP.test(slots[i].syllable || '');
  });
  const words = (from, n) => { const w = []; let c = ''; for (let i = from; i < syl1.length && w.length < n; i++) { c += syl1[i].t; if (!syl1[i].cont) { if (c) w.push(c); c = ''; } } return w.join(' ') + (w.length === n ? ' …' : ''); };
  const refSyls = () => ref.after ? gregVsTplSyls(gregVsRefSlots(ti, ref)) : syl1.slice(nV());
  const autoShort = () => gregVsShortText(refSyls(), gregVsHasResp(ti, ref));
  const drawRef = () => {
    const box = document.getElementById('vs-ref'), cur = ref.entry && !ref.after ? slots.indexOf(ref.entry) : -1;
    const rTxt = ref.after ? gregSylsToText(refSyls()) : '';
    box.innerHTML = '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><b>Kehrvers</b> ' + (ref.after ? '<span>nach der Strophe: <i>«' + ntEscAttr(rTxt) + '»</i></span>'
      : '<label style="display:flex;gap:4px;align-items:center;flex:1;min-width:200px">beginnt bei <select id="vs-ref-at" style="flex:1;min-width:0;font-size:12px"><option value="-1">– kein Kehrvers –</option>' +
        phraseStarts().map(i => '<option value="' + i + '"' + (i === cur ? ' selected' : '') + '>' + ntEscAttr(words(i, 4)) + '</option>').join('') + '</select></label>') + '</div>' +
      (ref.entry ? '<div style="margin-top:5px;line-height:1.7"><label><input type="radio" name="vs-refm" value="full"' + (ref.m === 'full' ? ' checked' : '') + '> bei jeder Strophe ganz ausschreiben</label><br>' +
        '<label><input type="radio" name="vs-refm" value="short"' + (ref.m === 'short' ? ' checked' : '') + '> nur einmal ganz, danach Kurzform:</label> <input id="vs-ref-t" autocapitalize="off" autocorrect="off" spellcheck="false" style="font-size:13px;width:150px;font-family:inherit"></div>' : '');
    const at = document.getElementById('vs-ref-at');
    if (at) at.onchange = () => {
      const o = nV(), refO = syl1.slice(o), i = +at.value, tx = drafts.map(d => gregVerseParse(d, known));
      ref.entry = i > 0 ? slots[i] : null; ref.off = i <= 0; ref.t = '';
      const n = nV();   // Strophentexte an den neuen Beginn anpassen: kürzen bzw. um den bisherigen Kehrversteil ergänzen
      drafts = tx.map((p, k) => !drafts[k].trim() ? drafts[k] : gregSylsToText(n <= o ? p.slice(0, n) : p.concat(refO.slice(0, n - o))));
      drawRef(); intro(); draw();
    };
    box.querySelectorAll('input[name="vs-refm"]').forEach(x => x.onchange = () => { ref.m = x.value; });
    const ti0 = document.getElementById('vs-ref-t');
    if (ti0) { ti0.value = ref.t || autoShort(); ti0.oninput = () => { ref.t = ti0.value; }; ti0.onfocus = () => { if (ref.m !== 'short') { ref.m = 'short'; box.querySelector('input[value="short"]').checked = true; } }; }
  };
  const esc = s => ntEscAttr(s);
  const draw = () => {
    list.innerHTML = drafts.map((d, k) =>
      '<div style="border:1px solid #c8bfa0;border-radius:4px;padding:6px;margin-bottom:8px">' +
      '<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;flex-wrap:wrap"><b style="font-size:13px">Strophe ' + (k + 2) + '</b><span class="vs-stat" data-k="' + k + '" style="font-size:11px;flex:1"></span>' +
      '<button class="b vs-pick" data-k="' + k + '" style="font-size:11px;padding:1px 6px" title="Diese Strophe steht schon mit eigenen Noten im Stück: erste und letzte Note antippen – der Text wird übernommen, die Noten werden bei der Umwandlung ersetzt">▭ aus Noten …</button>' +
      '<button class="b vs-del" data-k="' + k + '" style="font-size:11px;padding:1px 6px" title="Strophe entfernen">🗑</button></div>' +
      (manual[k] ? '<div style="font-size:11px;color:#2a5a8a;margin-bottom:3px">aus vorhandenen Noten (Einträge ' + (manual[k][0] + 1) + '–' + (manual[k][1] + 1) + ') – diese werden beim Übernehmen ersetzt</div>' : '') +
      '<textarea class="vs-txt" data-k="' + k + '" rows="3" autocapitalize="off" autocorrect="off" spellcheck="false" style="width:100%;box-sizing:border-box;font-size:14px;font-family:inherit" placeholder="Text der Strophe ' + (k + 2) + (ref.entry ? ' (ohne Kehrvers)' : '') + '">' + esc(d) + '</textarea>' +
      '<div class="vs-prev" data-k="' + k + '" style="display:flex;flex-wrap:wrap;gap:3px;margin-top:4px;max-height:150px;overflow:auto"></div></div>').join('');
    list.querySelectorAll('.vs-txt').forEach(t => { t.oninput = () => { drafts[+t.dataset.k] = t.value; grow(t); prev(+t.dataset.k); }; grow(t); prev(+t.dataset.k); });
    list.querySelectorAll('.vs-del').forEach(b => b.onclick = () => {
      const k = +b.dataset.k; drafts.splice(k, 1);
      const m2 = {}; Object.keys(manual).forEach(x => { x = +x; if (x < k) m2[x] = manual[x]; else if (x > k) m2[x - 1] = manual[x]; }); manual = m2;
      draw();
    });
    list.querySelectorAll('.vs-pick').forEach(b => b.onclick = () => gregVerseStrophePick(+b.dataset.k));
  };
  const prev = k => {
    const p = gregVerseParse(strip(drafts[k]), known), M = nV(), ml = mel();   // eingefügter Text mit Kehrvers am Ende: gilt ohne ihn
    const box = list.querySelector('.vs-prev[data-k="' + k + '"]'), st = list.querySelector('.vs-stat[data-k="' + k + '"]');
    if (!box) return;
    const n = Math.max(M, p.length);
    let h = '';
    for (let i = 0; i < n; i++) {
      const over = i >= M, miss = i >= p.length;
      const t = miss ? '' : p[i].t + (p[i].cont && p[i].t ? '-' : '');
      h += '<span class="vs-chip" data-i="' + i + '" style="cursor:pointer;display:inline-flex;flex-direction:column;align-items:center;border:1px solid ' + (over || miss ? '#c0392b' : '#d8d0b8') + ';border-radius:3px;padding:0 3px;min-width:18px;background:' + (over ? '#fbe3df' : '#fffdf6') + '">' +
        '<span style="font-size:10px;color:#8a8270">' + (over ? '–' : esc(gregVsIn(ml[i]))) + '</span><span style="font-size:12px;color:' + (miss ? '#c0392b' : '#1a1a0a') + '">' + (miss ? '·' : esc(gregVsIn(t) || '~')) + '</span></span>';
    }
    box.innerHTML = p.length ? h : '';
    // Note antippen: ohne Silbe setzen (~) bzw. wieder entfernen; der Text wird entsprechend umgeschrieben
    box.querySelectorAll('.vs-chip').forEach(c => c.onclick = () => {
      const i = +c.dataset.i, q = gregVerseParse(strip(drafts[k]), known);
      if (i < q.length && q[i].skip) q.splice(i, 1);
      else if (i < q.length && !q[i].t) return;
      else q.splice(i, 0, { t: '', cont: false, skip: true });
      drafts[k] = gregSylsToText(q);
      const ta = list.querySelector('.vs-txt[data-k="' + k + '"]'); if (ta) { ta.value = drafts[k]; grow(ta); }
      prev(k);
    });
    if (!drafts[k].trim()) { st.textContent = ''; return; }
    if (p.length === M) { st.style.color = '#3d6b35'; st.textContent = '✓ ' + p.length + ' Silben passen'; }
    else if (p.length > M) { st.style.color = '#c0392b'; st.textContent = '⚠ ' + p.length + ' Silben für ' + M + ' Noten – Überzählige kommen auf die letzte Note'; elBtns(st, drafts[k], t => { drafts[k] = t; const ta = list.querySelector('.vs-txt[data-k="' + k + '"]'); if (ta) { ta.value = t; grow(ta); } prev(k); }); }
    else { st.style.color = '#c0392b'; st.textContent = '⚠ ' + p.length + ' Silben für ' + M + ' Noten – ' + (M - p.length) + ' Noten ohne Silbe'; }
    hint1();
  };
  document.getElementById('vs-add').onclick = () => { drafts.push(''); draw(); const ts = list.querySelectorAll('.vs-txt'); if (ts.length) ts[ts.length - 1].focus(); };
  ta1.value = draft1; read1(); intro(); drawRef(); draw(); grow(ta1);
  ta1.oninput = () => { grow(ta1); if (read1()) { if (document.activeElement !== document.getElementById('vs-ref-t')) drawRef(); intro(); drafts.forEach((d, k) => prev(k)); } };
  const bEl = document.getElementById('modal-btns');
  const mk = (label, fn, css) => { const b = document.createElement('button'); b.className = 'b'; b.textContent = label; if (css) b.style.cssText = css; b.onclick = fn; bEl.appendChild(b); };
  mk('Abbrechen', () => { window._gregVsState = null; closeModal(); });
  mk('✓ Übernehmen', () => {
    if (draft1 !== draft1Orig && !read1()) { ta1.focus(); ta1.scrollIntoView({ block: 'center' }); return; }   // Strophe 1 geändert, aber Silben passen nicht auf die Noten
    // von Hand angelegte Strophen (aus Noten) werden zu Strophen-Kopien und dann ersetzt
    const tplSet0 = new Set(ti.ents);
    const marks = [];
    Object.keys(manual).forEach(k => { const [a, b, ra] = manual[k]; for (let i = (ra != null ? ra : a); i <= b && i < gregEntries.length; i++) if (!tplSet0.has(gregEntries[i])) marks.push([gregEntries[i], +k + 2, i < a]); });
    const hadVs = new Map(), hadTail = new Map(); marks.forEach(([e, n, tl]) => { hadVs.set(e, e.vsCopy); e.vsCopy = n; if (tl && !e.vsTail) { e.vsTail = true; hadTail.set(e, 1) } });
    gregEntries.forEach(e => { if (tplSet0.has(e)) e.vsTpl = true; });
    if ((own0 || marks.length) && gregVerseCopiesEdited() && !confirm((gregVerseCopiesDiff().length > 1 ? 'Die Noten der Strophen ' + gregVerseCopiesDiff().join(', ') + ' weichen' : 'Die Noten von Strophe ' + gregVerseCopiesDiff()[0] + ' weichen') + ' von der Vorlage ab (von Hand geändert oder so gedruckt, z. B. bei einem verschluckten Vokal). Sie werden ' + (mode === 'own' ? 'durch Kopien der Vorlage ersetzt' : 'entfernt (Text kommt unter die Vorlage)') + ' – diese Abweichungen gehen verloren. Fortfahren?')) {
      hadVs.forEach((v, e) => { if (v) e.vsCopy = v; else delete e.vsCopy; });
      hadTail.forEach((v, e) => { delete e.vsTail; });
      return;
    }
    window._gregVsState = null;
    const keep = drafts.map(d => strip(d).trim()).filter(Boolean);
    // Undo-Schnappschuss ohne die temporären Markierungen (vsCopy/vsTail der erkannten Strophen) aufnehmen
    const curVs = new Map(); hadVs.forEach((v, e) => curVs.set(e, [e.vsCopy, e.vsTail]));
    hadVs.forEach((v, e) => { if (v) e.vsCopy = v; else delete e.vsCopy; });
    hadTail.forEach((v, e) => { delete e.vsTail; });
    gregPush();
    curVs.forEach(([c, t], e) => { e.vsCopy = c; if (t) e.vsTail = t; });
    if (ti.numOwn) { const s0 = gregVerseSlots(ti.ents)[0]; if (s0) s0.vsNum = ti.numKind === 'syl'; } // Wahl «nummerieren» merken
    if (drop.length) {   // verschluckte Vokale der 1. Strophe: Note entfällt, Silbe kursiv zur nächsten (in gregVersesApplyAll)
      const m = []; gregVerseParse(draft1).forEach(x => (x.els || []).forEach(t => m.push(t)));
      drop.forEach(e => { const t = m.splice(Math.max(0, m.findIndex(x => gregVsNz(x) === gregVsNz(gregVsClean(e.syllable)))), 1)[0]; if (t && !gregVsElAlone(e)) { e.syllable = (/^\s*\d+\.\s*/.exec(e.syllable || '') || [''])[0] + t; e.italic = false; } });
      const weg = gregVsElMerge(ti.ents); gregEntries = gregEntries.filter(e => !weg.has(e)); ti.ents = ti.ents.filter(e => !weg.has(e));
    }
    if (draft1 !== draft1Orig) gregVsSetFirst(gregVerseSlots(ti.ents), gregVerseParse(draft1));
    ti.ref = ref;
    gregVersesApplyAll(mode, keep, ti, true);
    closeModal();
    gregGst(keep.length ? (keep.length + 1) + ' Strophen ' + (mode === 'own' ? 'mit eigenen Noten' : 'unter der Melodie') + ' – bitte im Notenbild prüfen.' : 'Weitere Strophen entfernt.');
  }, 'background:#3d6b35;color:#fff;border-color:#3d6b35');
}

// Geänderten Text der 1. Strophe in die Vorlage übernehmen: nur Silben, die sich wirklich ändern (Zentrierung {…}, Markup und ℟ bleiben sonst erhalten)
function gregVsSetFirst(slots, p) {
  const old = gregVsTplSyls(slots);
  slots.forEach((e, i) => {
    const x = p[i]; if (!x) return;
    if (x.t !== old[i].t) {
      const pre = (/^\s*\d+\.\s*/.exec(e.syllable || '') || [''])[0], rest = String(e.syllable || '').slice(pre.length);
      e.syllable = pre + (NT_VS_RESP.exec(rest) || [''])[0] + x.t; e.italic = false;
      if (x.skip && !e.syllable.trim()) e.vsSkip = true; else delete e.vsSkip;
    }
    if (!!x.cont !== old[i].cont) { e.wordEnd = !x.cont; e.hyphen = !!x.cont; }
  });
}
// Strophen neu anordnen: mode 'stack' (Text untereinander) oder 'own' (eigene Noten); ti.ref = Kehrvers (gregVerseRef)
// Kurzform des Kehrverses steht nach dem Trennstrich am Strophenende («… ia. ‖ ℟. In cordis.», Meldung Matthias, Build 509).
// Ältere Stände (Build 501–507) hatten sie davor: beim Laden verschieben.
function gregVsShortAt(list, i) { while (list[i] && list[i].type === 'divisio') i++; return i; }
function gregVsShortFix(list) {
  if (!Array.isArray(list)) return list;
  const kopie = e => e && e.type === 'textonly' && e.vsCopy && e.vsTail;
  for (let i = list.length - 2; i >= 0; i--) {
    const e = list[i]; if (!e || !(e.vsShort || kopie(e))) continue;
    if (list[i + 1] && list[i + 1].type === 'divisio' && !(list[i - 1] && list[i - 1].type === 'divisio')) { const j = gregVsShortAt(list, i + 1); list.splice(j, 0, e); list.splice(i, 1); }
  }
  for (let i = list.length - 2; i >= 0; i--) {
    const e = list[i]; if (!e) continue;
    // eigene Noten, fortlaufend: Doppelstrich zwischen Kurzform und nächster Strophe (Build 510)
    if (kopie(e) && list[i + 1] && list[i + 1].type !== 'linebreak' && list[i + 1].type !== 'divisio') list.splice(i + 1, 0, { type: 'divisio', div: '::', vsCopy: e.vsCopy, vsTail: true });
    // Text untereinander: Kurzform als eigener Eintrag (Build 501–509) → unter die erste Kehrvers-Silbe
    if (e.type === 'textonly' && e.vsShort) {
      const j = list.findIndex((x, q) => q > i && x && x.type === 'note'), n = list.slice(0, i).reduce((m, x) => Math.max(m, x && Array.isArray(x.verses) ? x.verses.length : 0), 0);
      if (j < 0 || !n || !list[j].vsRef || !list.slice(i + 1, j).every(x => x && (x.type === 'linebreak' || gregVsIsResp(x)))) continue;
      const r = list[j], lb = list.slice(i + 1, j).find(x => x.type === 'linebreak');
      r.verses = Array.from({ length: n }, () => String(e.text || '')); r.vsShr = true; if (lb) r.vsLb = lb.justify ? 'z' : 'Z';
      list.splice(i, j - i, ...list.slice(i + 1, j).filter(x => x.type !== 'linebreak'));
    }
  }
  return list;
}
// Eigene Noten je Strophe: Die Strophen folgen fortlaufend aufeinander, ausser der Schalter «Jede Strophe auf neuer Zeile» ist an (vsNl an der
// ersten Note; Wunsch Matthias, Build 509). Die Zeilenumbrüche der Vorlage gehören zu «Text untereinander» (breite Zeilen): sie fallen hier weg, die folgende
// Note merkt sie sich (vsLb), beim Zurückwechseln kommen sie wieder. Mit Schalter bleiben jene nach einem Doppelstrich (Kehrvers auf neuer Zeile).
// Danach von Hand gesetzte Umbrüche gelten (vsOwn = Layout schon umgestellt: 'n' mit, 'f' ohne Schalter).
function gregVsBreaks(mode, tplEnts, nl) {
  const first = gregVerseSlots(tplEnts)[0], inTpl = new Set(tplEnts); if (!first) return;
  const a = gregEntries.indexOf(tplEnts[0]), b = gregEntries.indexOf(tplEnts[tplEnts.length - 1]);
  const nachStrich = i => { let k = i - 1; while (k > a && gregEntries[k].type === 'linebreak') k--; return gregEntries[k].type === 'divisio' && gregEntries[k].div === '::'; };
  const weg = f => { for (let i = b; i > a; i--) {
    if (!gregEntries[i] || gregEntries[i].type !== 'linebreak' || !f(i) || !gregEntries.slice(a, i).some(e => e.type === 'note')) continue;
    const nx = gregEntries.slice(i + 1, b + 1).find(e => inTpl.has(e) && e.type === 'note'); if (!nx) continue;
    nx.vsLb = gregEntries[i].justify ? 'z' : 'Z'; gregEntries.splice(i, 1);
  } };
  // Umbruch vor die Note, aber auch vor ein ℟ als eigenes Zeichen davor
  const her = f => { for (let i = b; i >= a; i--) {
    const e = gregEntries[i]; if (!inTpl.has(e) || !e.vsLb) continue;
    let j = i; while (j > a && gregVsIsResp(gregEntries[j - 1])) j--;
    if (!f(j)) continue;
    const lb = { type: 'linebreak', vsTpl: true }; if (e.vsLb === 'z') lb.justify = true;
    delete e.vsLb; if (j > a && gregEntries[j - 1].type !== 'linebreak') gregEntries.splice(j, 0, lb);
  } };
  if (mode === 'own') {
    if (!first.vsOwn) weg(i => !(nl && nachStrich(i)));
    else if (nl && first.vsOwn !== 'n') her(nachStrich);
    else if (!nl && first.vsOwn !== 'f') weg(nachStrich);
    first.vsOwn = nl ? 'n' : 'f';
  } else { her(() => true); delete first.vsOwn; }
  if (nl) first.vsNl = true; else delete first.vsNl;
}
// Umbruch direkt vor dem Kehrvers (auch vor ℟ als eigenem Zeichen): Index oder -1
function gregVsBreakBefore(entry) {
  let i = gregEntries.indexOf(entry) - 1; while (i >= 0 && gregVsIsResp(gregEntries[i])) i--;
  return i >= 0 && gregEntries[i].type === 'linebreak' ? i : -1;
}
// «Text untereinander» mit Kurzform: der Kehrvers schliesst direkt an den Doppelstrich an, damit die Kurzformen in den Zeilen ihrer Strophen stehen.
// Der Umbruch davor fällt beim Umstellen weg (gemerkt in vsLb, vsShr = schon umgestellt); danach von Hand gesetzte bleiben.
function gregVsRefBreak(entry, short, hand) {
  if (!entry) return;
  if (short) {
    if (!hand) for (let i; (i = gregVsBreakBefore(entry)) >= 0;) { entry.vsLb = gregEntries[i].justify ? 'z' : 'Z'; gregEntries.splice(i, 1); }
    entry.vsShr = true;
  } else if (entry.vsShr) {
    delete entry.vsShr;
    if (entry.vsLb && !entry.vsTpl) {   // Kehrvers nach der Vorlage (die Umbrüche der Vorlage selbst führt gregVsBreaks)
      let i = gregEntries.indexOf(entry); while (i > 0 && gregVsIsResp(gregEntries[i - 1])) i--;
      const lb = { type: 'linebreak' }; if (entry.vsLb === 'z') lb.justify = true;
      delete entry.vsLb; if (i > 0 && gregEntries[i - 1].type !== 'linebreak') gregEntries.splice(i, 0, lb);
    }
  }
}
function gregVersesApplyAll(mode, keep, ti, noPush) {
  if (!noPush) gregPush();
  { const weg = gregVsElMerge(ti.ents); if (weg.size) { gregEntries = gregEntries.filter(e => !weg.has(e)); ti.ents = ti.ents.filter(e => !weg.has(e)); } }   // gedruckte Note auf einem verschluckten Vokal
  const ref = ti.ref || gregVerseRef(ti), slots0 = gregVerseSlots(ti.ents);
  const tplSet = new Set(ti.ents);
  gregEntries.forEach(e => { if (tplSet.has(e)) e.vsTpl = true; else delete e.vsTpl; });
  const pbs = [];   // Seitenumbrüche in den Strophen bleiben an derselben Silbe (Build 535)
  if (mode === 'own') [...new Set(gregEntries.map(e => e.vsCopy).filter(Boolean))].forEach(n => gregVerseSlots(gregEntries.filter(e => e.vsCopy === n && !e.vsTail)).forEach((e, i) => { if (e.pb) pbs.push([n, i]); }));
  gregEntries = gregEntries.filter(e => !e.vsCopy && !e.vsShort);
  gregEntries.forEach(e => { if (e.verses) delete e.verses; if (e.vsRef) delete e.vsRef; });
  const brkHand = !!(ref.entry && ref.entry.vsShr && gregVsBreakBefore(ref.entry) >= 0);   // nach dem Umstellen von Hand gesetzt: bleibt
  if (ti.nr != null) gregVsNrSet(ti.nr);
  const nl = ti.nl != null ? !!ti.nl : !!(slots0[0] && slots0[0].vsNl);
  gregVsBreaks(mode === 'own' && keep.length ? 'own' : 'stack', gregEntries.filter(e => e.vsTpl), nl);
  gregVsRefBreak(ref.entry, mode !== 'own' && keep.length && ref.m === 'short', brkHand);
  const tplEnts = gregEntries.filter(e => e.vsTpl);
  const known = gregVsKnown(gregVsTplSyls(slots0));
  // Wahl merken: an der ersten Kehrvers-Note; «kein Kehrvers» an der ersten Note der Vorlage
  if (slots0[0]) delete slots0[0].vsRef;
  if (ref.entry) {
    if (!ref.t) ref.t = gregVsShortText(gregVsTplSyls(gregVsRefSlots(ti, ref)), gregVsHasResp(ti, ref));
    ref.entry.vsRef = { m: ref.m, t: ref.t };
  } else if (slots0[0] && ref.off) slots0[0].vsRef = false;
  const vEnts = gregVsVerseEnts(tplEnts, ref);
  if (mode === 'own') {
    gregVerseOwnApply(keep, ti.numKind, ref, known, nl);
    gregEntries.forEach(e => { if (e.vsCopy) delete e.pb; });   // nicht aus der Vorlage übernehmen
    pbs.forEach(([n, i]) => { const e = gregVerseSlots(gregEntries.filter(x => x.vsCopy === n && !x.vsTail))[i]; if (e) e.pb = true; });
  }
  else keep.forEach((d, k) => {
    const p = gregVerseParse(d, known);
    if (ti.numKind && p.length) p[0].t = (k + 2) + '. ' + p[0].t;
    gregVerseApply(vEnts, k, p);
  });
  // Kehrvers unter den gleichen Noten: ausgeschrieben in jeder Strophenzeile, oder nur in der ersten und danach als Kurzform am Ende jeder Strophe
  if (mode !== 'own' && keep.length && ref.entry) {
    if (ref.m === 'short') {
      ref.entry.verses = keep.map(() => gregVsShortOut(ref.t));   // 1. Zeile ganzer Kehrvers, darunter je Strophe die Kurzform (Build 510)
    } else {
      const resp = gregVsHasResp(ti, ref);
      gregVsRefSlots(ti, ref).forEach((e, i) => {
        const v = String(e.syllable || '').replace(NT_VS_RESP, '').replace(/-$/, '') + (gregVsCont(e) && String(e.syllable || '').trim() ? '-' : '');
        e.verses = keep.map(() => (resp && i === 0 ? 'R/. ' : '') + v);
      });
    }
  }
  gregSelectedIndices.clear();
  gregRefreshList(); gregBlockSync();
}
// Steht vor dem Kehrvers ein ℟ (in der Silbe oder als eigener Eintrag)?
function gregVsHasResp(ti, ref) {
  if (!ref.entry) return false;
  if (NT_VS_RESP.test(ref.entry.syllable || '')) return true;
  for (let q = gregEntries.indexOf(ref.entry) - 1, n = 0; q >= 0 && n < 4; q--, n++) { const x = gregEntries[q]; if (x.vsShort || x.type === 'divisio' || x.type === 'linebreak') continue; return gregVsIsResp(x); }
  return false;
}
// Nummern der Strophen, deren Noten von der Vorlage abweichen (von Hand geändert oder so gedruckt)
function gregVerseCopiesDiff() {
  const sig = arr => arr.filter(e => e.type === 'note' && !gregVsElAlone(e)).map(e => (e.pitches || []).join('') + (e.neume || '')).join('|');
  const te = gregEntries.filter(e => e.vsTpl && !e.vsCopy), tpl = sig(te), re = te.find(e => e.vsRef), tplV = re ? sig(gregVsVerseEnts(te, { entry: re })) : tpl;
  const by = {};
  gregEntries.forEach(e => { if (e.vsCopy && !e.vsTail) (by[e.vsCopy] = by[e.vsCopy] || []).push(e); });
  return Object.keys(by).filter(n => { const x = sig(by[n]); return x !== tpl && x !== tplV; });
}
const gregVerseCopiesEdited = () => gregVerseCopiesDiff().length > 0;
// Schnellwechsel zwischen «Text untereinander» und «eigene Noten» (Texte bleiben erhalten)
function gregVersesSwitchLayout() {
  if (window._ntTab !== 'greg') switchTab('greg');
  gregVerseSanitize();
  const own = gregEntries.some(e => e.vsCopy);
  const ti = gregVerseTplInfo(gregVerseTemplate());
  ti.ref = gregVerseRef(ti);
  const vE = gregVsVerseEnts(ti.ents, ti.ref), sy = gregVsTplSyls(gregVerseSlots(ti.ents)), nV = gregVerseSlots(vE).length;
  let texts;
  if (own) texts = gregVerseOwnTexts(gregEntries).map(t => gregVsStripRef(t, nV, sy.slice(nV), gregVsKnown(sy)));
  else { texts = []; const n = gregVerseCount(vE); for (let k = 0; k < n; k++) texts.push(gregVsStripNum(gregVerseText(vE, k))); }
  texts = texts.map(t => t.trim()).filter(t => t && t.replace(/[~\s]/g, ''));
  if (!texts.length) { gregGst('Noch keine weiteren Strophen – zuerst unter «📜 Strophen …» erfassen.'); return; }
  if (own && gregVerseCopiesEdited() && !confirm('Die Noten der Strophen 2+ wurden von Hand geändert – beim Wechsel auf «Text untereinander» gehen diese Änderungen verloren. Fortfahren?')) return;
  gregVersesApplyAll(own ? 'stack' : 'own', texts, ti);
  gregGst((texts.length + 1) + ' Strophen jetzt ' + (own ? 'als Text untereinander (gleiche Noten)' : 'mit eigenen Noten') + ' – ↩ macht es rückgängig.');
}

// Introitus-Gloria-Patri je Modus (Graduale, vollständig ausgeschrieben; Quelle: GregoBase «Gloria Patri I–VIII»), alt = weitere Schlüsse (E u o u a e)
const NT_GP_INTROIT = {"1":{"c":"c4","g":"Gló(f)ri(gh)a(h) Pa(h)tri,(h) et(h) Fí(h)li(h)o,(h.) (,) et(h) Spi(h)rí(hj)tu(h)i(h) San(hg~)cto.(gh..) *(:) Sic(gf)ut(gh) e(h)rat(h) in(h) prin(h)cí(h)pi(h)o,(h.) (,) et(h) nunc,(hj) et(h) sem(hg~)per,(gh..) (:) et(gf) in(gh) sǽ(h)cu(h)la(h) sæ(h)cu(hjh)ló(g')rum.(f) A(fff)men.(d.)","alt":[["h","hjh","g'","f","fg","h."],["h","hjh","g'","f","fff","dc/df.."],["h","hjh","g","f","f!gh","hgg"],["h","hjh","g","f","f!gh","h"]]},"2":{"c":"f3","g":"Gló(e)ri(fe)a(eh) Pa(h)tri,(h) et(h) Fí(h)li(h)o,(h.) (,) et(h) Spi(h)rí(hg)tu(hi)i(i) San(hi)cto.(h.) *(:) Sic(hf)ut(fh) e(h)rat(h) in(h) prin(h)cí(h)pi(h)o,(h.) (,) et(hg) nunc,(hi) et(i) sem(hi)per,(h.) (:) et(hf) in(fh) sǽ(h)cu(h)la(h) sæ(h')cu(i)ló(hf)rum.(h) A(ge)men.(fgf.)","alt":[]},"3":{"c":"c4","g":"Gló(g)ri(hj)a(j) Pa(j)tri,(j) et(j) Fí(j)li(j)o,(j.) (,) et(j) Spi(j)rí(k)tu(j)i(j) San(ih~)cto.(jjj) *(:) Sic(ig)ut(hj) e(j)rat(j) in(j) prin(j)cí(j)pi(j)o,(j.) (,) et(j) nunc,(k) et(j) sem(ih~)per,(jjj) (:) et(ig) in(hj) sǽ(j)cu(j)la(j) sæ(j)cu(jji)ló(hg)rum.(h') A(i)men.(gh..)","alt":[["j","jji","hg","h","i","g"]]},"4":{"c":"c4","g":"Gló(hg)ri(gh)a(h) Pa(h)tri,(h) et(h) Fí(h)li(h)o,(h.) (,) et(h) Spi(h)rí(hg)tu(gi)i(i) San(hi)cto.(h.) *(:) Sic(hg)ut(gh) e(h)rat(h) in(h) prin(h)cí(h)pi(h)o,(h.) (,) et(hg) nunc,(gi) et(i) sem(hi)per,(h.) (:) et(hg) in(gh) sǽ(h)cu(h)la(h) sæ(h)cu(h)ló(gf)rum.(gh) A(g)men.(e.)","alt":[["h","h","gf","gh","g","egff"]]},"5":{"c":"c3","g":"Gló(d)ri(f)a(h) Pa(h)tri,(h) et(h) Fí(h)li(h)o,(h.) (,) et(h) Spi(h)rí(h)tu(h)i(i) San(i)cto.(h.) *(:) Sic(f)ut(h) e(h)rat(h) in(h) prin(h)cí(h)pi(h)o,(h.) (,) et(h) nunc,(h) et(i) sem(i)per,(h.) (:) et(f) in(h) sǽ(h)cu(h)la(h) sæ(h)cu(h)ló(i)rum.(g) A(h)men.(f.)","alt":[["h","h","i","g","h","fefvEDe."]]},"6":{"c":"c4","g":"Gló(fg)ri(gf)a(gh) Pa(h)tri,(h) et(h) Fí(h)li(h)o,(h.) (,) et(h) Spi(g)rí(ixi)tu(h)i(h) San(g)cto.(f.) *(:) Sic(f)ut(gh) e(h)rat(h) in(h) prin(h)cí(h)pi(h)o,(h.) (,) et(g) nunc,(ixi) et(h) sem(g)per,(f.) (:) et(f) in(gh) sǽ(hj)cu(g)la(f) sæ(f')cu(g)ló(fd)rum.(f') A(g)men.(f.)","alt":[["f'","g","fd","f'","g","f'/ghg."]]},"7":{"c":"c3","g":"Gló(ehg)ri(hi)a(i) Pa(i)tri,(i) et(i) Fí(i)li(i)o,(i.) (,) et(i) Spi(i)rí(ik)tu(j)i(j) San(ji~)cto.(ij..) *(:) Sic(ig)ut(hi) e(i)rat(i) in(i) prin(i)cí(i)pi(i)o,(i.) (,) et(i) nunc,(ik) et(j) sem(ji~)per,(ij..) (:) et(ig) in(hi) sǽ(i)cu(i)la(i) sæ(i)cu(i!jwk)ló(i')rum.(h) A(hhh)men.(fe..)","alt":[["i","ij/kj","i","h","hhhg","fe!iv"]]},"8":{"c":"c4","g":"Gló(g)ri(hg)a(gj) Pa(j)tri,(j) et(j) Fí(j)li(j)o,(j.) (,) et(j) Spi(j)rí(ji)tu(jk)i(k) San(jk)cto.(j.) *(:) Sic(jh)ut(hj) e(j)rat(j) in(j) prin(j)cí(j)pi(j)o,(j.) (,) et(ji) nunc,(jk) et(k) sem(jk)per,(j.) (:) et(jh) in(hj) sǽ(j)cu(j)la(j) sæ(j)cu(jji)ló(gh)rum.(ji) A(h)men.(g.)","alt":[["j","jji","gh","ji","h","ghd___/ffg."]]}};

