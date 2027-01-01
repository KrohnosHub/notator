// ── Antiphon mit Versen (Build 532, Meldung Matthias, «Lumen ad revelationem») ──
// Aufbau: Antiphon :: Vers :: Stichwort («Lumen.») Vers :: Stichwort … Die Verse sind verschieden lang, deshalb passt der Strophen-Assistent
// (gleich viele Silben auf dieselben Noten) nicht. Das Stichwort meint immer die ganze Antiphon (Rubrik: «repetitur post quemlibet versum»).
// Erkannt wird es am Wortlaut: gleicher Anfang wie die Antiphon, mit Noten auch gleiche Töne.

// tok: {k: 'n' Silbe/Note (s Text, c Wort geht weiter, p Töne) | 'x' Text ohne Noten | 'b' Doppelstrich | 'l' Zeilenumbruch | 'o' anderes}
// at: Index des Doppelstrichs nach der Antiphon (sonst der erste). Liefert {a, b0, verses: [{from, to, cue: {from, to, k, t}}]} oder null
function ntAntSeg(tok, at) {
  const woerter = l => { const w = []; let c = ''; l.forEach(x => { const t = gregVsNz(x.s); c += t; if (!x.c && (t || c)) { if (c) w.push(c); c = ''; } }); if (c) w.push(c); return w; };
  const a = tok.findIndex(x => x.k === 'n'), b0 = at != null ? at : tok.findIndex((x, i) => i > a && x.k === 'b');
  if (a < 0 || b0 <= a) return null;
  const A = tok.slice(a, b0).filter(x => x.k === 'n'), aw = woerter(A), ap = A.map(x => x.p).join('');
  const anfang = w => w.length > 0 && w.join('').length > 2 && w.length <= aw.length && w.every((x, i) => x === aw[i]);
  const verses = []; let s = b0 + 1;
  while (s < tok.length) {
    let e = s; while (e < tok.length && tok[e].k !== 'b') e++;
    const to = Math.min(e + 1, tok.length), prev = verses[verses.length - 1]; let from = s;
    if (prev && !prev.cue) {
      const n0 = tok.findIndex((x, i) => i >= s && x.k === 'n'), x0 = tok.findIndex((x, i) => i >= s && x.k === 'x');
      if (x0 >= 0 && x0 < e && (n0 < 0 || x0 < n0) && anfang(String(tok[x0].s).split(/\s+/).map(gregVsNz).filter(Boolean))) {
        let z = x0 + 1; while (z < e && tok[z].k === 'o' && tok[z].cu) z++;
        prev.cue = { from: s, to: z, k: 'x', t: String(tok[x0].s).trim() }; from = z;
      } else {
        const N = tok.slice(s, e).filter(x => x.k === 'n'), w = woerter(N), p = N.map(x => x.p).join('');
        if (aw.length > 1 && anfang(w) && ap.startsWith(p)) { prev.cue = { from: s, to, k: w.length === aw.length && p === ap ? 'v' : 'n', t: '' }; s = to; continue; }
      }
    }
    if (tok.slice(from, e).some(x => x.k === 'n')) verses.push({ from, to, cue: null });
    s = to;
  }
  return { a, b0, verses };
}

// ── Wiedergabe: beim Stichwort die ganze Antiphon ──
function ntAntRepOn(g) { return !/(^|\n)\s*notator-antiphon-repeat:\s*off/i.test(String(g || '').split('%%')[0]); }
// Spielfolge aus dem GABC: parts = Abschnitte in der Reihenfolge, in der sie erklingen, mit gedruckten Noten (ra–rb) und Notenereignissen (ea–eb);
// stich = Ereignisse eines Stichworts mit Noten, an dessen Stelle die Antiphon erklingt. null = nichts zu wiederholen
function ntAntPlan(g) {
  g = String(g || ''); if (!ntAntRepOn(g)) return null;
  const i = g.indexOf('%%'), head = i >= 0 ? g.slice(0, i + 2) : '', body = i >= 0 ? g.slice(i + 2) : g;
  if (body.indexOf('|') >= 0) return null;   // Strophen untereinander: eigene Wiederholung (ntVerseExpandGabc)
  const re = /([^()]*)\(([^)]*)\)/g, gs = []; let m, clefs = 0;
  while ((m = re.exec(body))) gs.push({ s: m.index, e: re.lastIndex, t: m[1], n: m[2] });
  const tok = gs.map((x, k) => {
    if (/^\s*[cf]b?[1-5](@[cf]b?[1-5])?\s*$/.test(x.n)) { clefs++; return { k: 'o' }; }
    if (/::/.test(x.n)) return { k: 'b' };
    const p = x.n.replace(/\[[^\]]*\]/g, '').replace(/[a-m]\+/gi, '').replace(/[a-m][xy#]/gi, '').replace(/[^a-m]/gi, '').toLowerCase(), t = gregVsClean(x.t);
    if (p) return { k: 'n', s: t, c: !!gs[k + 1] && !/^\s/.test(gs[k + 1].t), p };
    return /<i>/.test(x.t) || !gregVsNz(t) ? { k: 'o', cu: /[a-m]\+/i.test(x.n) } : { k: 'x', s: t };
  });
  if (clefs > 1) return null;   // Schlüsselwechsel: die Antiphon stünde im falschen Schlüssel
  const S = ntAntSeg(tok); if (!S || !S.verses.some(v => v.cue && v.cue.k !== 'v')) return null;
  const mem = {}, zahl = k => { if (!mem[k]) { const r = clParseGabc(head + '\n' + body.slice(0, k ? gs[k - 1].e : 0)); mem[k] = [r.rawNotes, r.events.filter(e => e.k === 'note').length]; } return mem[k]; };
  const teil = (x, y) => ({ s: gs[x].s, e: gs[y - 1].e, ra: zahl(x)[0], rb: zahl(y)[0], ea: zahl(x)[1], eb: zahl(y)[1] }), parts = [teil(0, S.b0 + 1)];
  S.verses.forEach(v => {
    parts.push(teil(v.from, v.to)); const c = v.cue; if (!c) return;
    if (c.k === 'v') parts.push(teil(c.from, c.to)); else parts.push(Object.assign(teil(S.a, S.b0 + 1), { stich: [zahl(c.from)[1], zahl(c.to)[1]] }));
  });
  const raw = zahl(gs.length)[0];
  // ausgeschrieben ab der gedruckten Note ab (0 = ganzes Stück); back: Nummer der gedruckten Note zur gespielten
  return { parts, raw, schreiben: ab => {
    let l = parts.map(x => Object.assign({}, x)), j = ab ? l.findIndex(x => !x.stich && x.rb > ab) : 0;
    if (ab) { const q = l.findIndex((x, n) => x.stich && n && l[n - 1].rb <= ab && (!l[n + 1] || l[n + 1].ra > ab)); if (q >= 0) j = q; }   // Stichwort angeklickt: dort beginnt die Antiphon
    l = l.slice(Math.max(0, j));
    if (ab && l.length && !l[0].stich && l[0].ra < ab) { const q = gs.findIndex((x, n) => zahl(n + 1)[0] > ab); l[0] = Object.assign(l[0], { s: gs[q].s, ra: zahl(q)[0] }); }
    const cl = gs.find(x => /^\s*[cf]b?[1-5]/.test(x.n)), cum = []; let n = 0; l.forEach(x => { cum.push(n); n += x.rb - x.ra; });
    return { gabc: head + '\n' + (cl ? '(' + cl.n + ') ' : '') + l.map(x => body.slice(x.s, x.e).replace(/^\s*\([cf]b?[1-5][^)]*\)/, '')).join(' '), back: k => { let q = l.length - 1; while (q > 0 && cum[q] > k) q--; return l[q].ra + k - cum[q]; } };
  } };
}

// ── Dialog (aus «Strophen …») ──
function gregAntTok(entries) {
  return entries.map(e => {
    if (e.type === 'divisio') return { k: e.div === '::' ? 'b' : 'o' };
    if (e.type === 'linebreak') return { k: 'l' };
    if (e.type === 'note') return { k: 'n', s: gregVsClean(e.syllable), c: gregVsCont(e), p: (e.pitches || []).join('').toLowerCase().replace(/[^a-m]/g, '') };
    if (e.type === 'textonly' && gregVsNz(e.text)) return { k: 'x', s: gregVsClean(e.text) };
    return { k: 'o', cu: e.type === 'raw' && /^\([a-m]\+\)$/i.test(e.gabc || '') };
  });
}
const gregAntText = l => gregSylsToText(gregVsTplSyls(gregVerseSlots(l)));
function gregAntAuto() {
  if (gregEntries.some(e => e.vsCopy || e.vsTpl || (e.verses && e.verses.some(Boolean)))) return null;
  const S = ntAntSeg(gregAntTok(gregEntries)); return S && S.verses.some(v => v.cue) ? S : null;
}
// Ist der Aufbau überhaupt möglich (Noten nach einem Doppelstrich)?
function gregAntMoeglich() { const S = ntAntSeg(gregAntTok(gregEntries)); return !!(S && S.verses.length); }
function gregAntShow(at) {
  const tok = gregAntTok(gregEntries), S = ntAntSeg(tok, at);
  if (!S || !S.verses.length) { gregGst('Kein Vers nach der Antiphon gefunden – nach der Antiphon muss ein Doppelstrich (::) stehen.'); return; }
  const ant = gregEntries.slice(0, S.b0), cues = S.verses.map(v => v.cue).filter(Boolean), viele = k => cues.filter(c => k.includes(c.k)).length;
  const t0 = (cues.find(c => c.k === 'x') || {}).t || gregVsShortText(gregVsTplSyls(gregVerseSlots(ant)), false).split(' ')[0].replace(/^(\p{Lu})(\p{Lu}+)/u, (m, x, y) => x + y.toLowerCase()).replace(/[^\p{L}]*$/u, '.');
  const nl0 = S.verses.slice(1).every(v => tok.slice(v.from, v.to).findIndex(x => x.k === 'l') >= 0 && tok.slice(v.from, v.to).findIndex(x => x.k === 'l') < tok.slice(v.from, v.to).findIndex(x => x.k === 'n')) && S.verses.length > 1;
  const weg = new Set(); let mode = viele(['v']) > viele(['x', 'n']) ? 'voll' : 'kurz';
  const enden = []; tok.forEach((x, i) => { if (x.k === 'b' && tok.slice(0, i).some(y => y.k === 'n') && tok.slice(i + 1).some(y => y.k === 'n') && enden.length < 6) enden.push(i); });
  const kurz = (t, n) => { const w = t.split(' '); return w.length > n ? w.slice(0, 2).join(' ') + ' … ' + w.slice(-2).join(' ') : t; };
  showModal('📜 Antiphon mit Versen', '', []);
  const body = document.getElementById('modal-body'), card = 'font-size:12px;margin-bottom:8px;padding:6px 8px;background:#f3eedd;border-radius:4px;line-height:1.7';
  body.innerHTML = '<div style="' + card + '"><b>Antiphon</b> (Kehrvers) bis <select id="va-at" style="max-width:100%;font-size:12px">' +
    enden.map(i => '<option value="' + i + '"' + (i === S.b0 ? ' selected' : '') + '>«' + ntEscAttr(gregAntText(gregEntries.slice(0, i)).split(' ').slice(-3).join(' ')) + '»</option>').join('') + '</select>' +
    '<div style="font-size:14px;line-height:1.4;margin-top:3px">' + ntEscAttr(gregAntText(ant)) + '</div></div>' +
    '<div style="' + card + '"><b>Nach jedem Vers</b><br>' +
    '<label><input type="radio" name="va-m" value="kurz"> nur das Stichwort:</label> <input id="va-t" autocapitalize="off" autocorrect="off" spellcheck="false" style="font-size:13px;width:130px;font-family:inherit"><br>' +
    '<label><input type="radio" name="va-m" value="voll"> die ganze Antiphon ausschreiben</label><br>' +
    '<label><input type="radio" name="va-m" value="ohne"> nichts</label></div>' +
    '<div style="' + card + '"><label><input type="checkbox" id="va-nl"> Jeder Vers beginnt auf neuer Zeile</label><br>' +
    '<label><input type="checkbox" id="va-rep"> Wiedergabe: beim Stichwort die ganze Antiphon spielen</label></div>' +
    '<div id="va-list"></div><button class="b" id="va-str" style="font-size:11px" title="Gleich lange Strophen auf dieselbe Melodie">Stattdessen als Strophen bearbeiten …</button>';
  const $ = id => document.getElementById(id), radio = () => document.querySelectorAll('input[name="va-m"]').forEach(r => { r.checked = r.value === mode; r.onchange = () => { mode = r.value; }; });
  radio(); $('va-t').value = t0; $('va-t').onfocus = () => { mode = 'kurz'; radio(); };
  $('va-nl').checked = nl0; $('va-rep').checked = ntAntRepOn(gregHdrExtra);
  $('va-at').onchange = () => gregAntShow(+$('va-at').value); $('va-str').onclick = () => { closeModal(); gregVersesShow(true); };
  const liste = () => {
    $('va-list').innerHTML = S.verses.map((v, i) => '<div style="display:flex;gap:6px;align-items:baseline;border:1px solid #c8bfa0;border-radius:4px;padding:5px 7px;margin-bottom:5px;font-size:13px' + (weg.has(i) ? ';opacity:.45;text-decoration:line-through' : '') + '"><b style="white-space:nowrap">Vers ' + (i + 1) + '</b><span style="flex:1">' +
      ntEscAttr(kurz(gregAntText(gregEntries.slice(v.from, v.to)), 9)) + '</span><span style="font-size:11px;white-space:nowrap;color:' + (v.cue ? '#3d6b35' : '#8a5a00') + '">' + (!v.cue ? 'ohne Kehrvers' : v.cue.k === 'v' ? '✓ ganze Antiphon' : '✓ Stichwort' + (v.cue.k === 'n' ? ' mit Noten' : '')) + '</span>' +
      '<button class="b va-del" data-i="' + i + '" style="font-size:11px;padding:1px 6px" title="' + (weg.has(i) ? 'Vers behalten' : 'Vers entfernen') + '">' + (weg.has(i) ? '↺' : '🗑') + '</button></div>').join('');
    document.querySelectorAll('.va-del').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (weg.has(i)) weg.delete(i); else weg.add(i); liste(); });
  };
  liste();
  const bEl = $('modal-btns'), mk = (t, fn, css) => { const b = document.createElement('button'); b.className = 'b'; b.textContent = t; if (css) b.style.cssText = css; b.onclick = fn; bEl.appendChild(b); };
  mk('Abbrechen', closeModal);
  mk('✓ Übernehmen', () => {
    const t = $('va-t').value.replace(/[()|<>{}]/g, '').trim() || t0, nl = $('va-nl').checked;
    gregPush();
    gregHdrExtra = String(gregHdrExtra || '').split('\n').filter(l => l.trim() && !/^\s*notator-antiphon-repeat:/i.test(l)).concat($('va-rep').checked ? [] : ['notator-antiphon-repeat: off;']).join('\n');
    gregEntries = gregAntApply(gregEntries, S, { mode, t, t0, nl, nl0, weg });
    gregSelectedIndices.clear(); gregRefreshList(); gregBlockSync(); closeModal();
    gregGst('Antiphon mit ' + (S.verses.length - weg.size) + ' Versen – bitte im Notenbild prüfen.');
  }, 'background:#3d6b35;color:#fff;border-color:#3d6b35');
}
// Neue Eintragsliste. Was schon passt (Stichwort mit gleichem Text, ausgeschriebene Antiphon), bleibt unverändert stehen.
function gregAntApply(ents, S, o) {
  const out = ents.slice(0, S.b0 + 1), strich = e => !!e && e.type === 'divisio' && e.div === '::', letzter = () => { let k = out.length - 1; while (k >= 0 && (out[k].type === 'comment' || out[k].type === 'linebreak')) k--; return out[k]; };
  const note = ents.slice(S.a, S.b0).find(e => e.type === 'note' && (e.pitches || []).length), wechsel = ents.some(e => e.type === 'raw' && /^\([cf]b?[1-5]/.test(e.gabc || ''));
  let off = ents.reduce((m, e) => Math.max(m, typeof e.mappingIdx === 'number' ? e.mappingIdx : -1), -1) + 1, schritt = off + 1;
  const ganz = () => {   // ohne «Ant.», Asteriskus (jetzt singen alle) und Zeilenumbrüche; «LU-MEN» → «Lu-men»
    let wort = true; const k = ents.slice(S.a, S.b0 + 1).filter(e => !['comment', 'linebreak'].includes(e.type) && !(e.type === 'special' && /^\s*\*+\s*$/.test(e.text || ''))).map(e => {
      const c = JSON.parse(JSON.stringify(e)); if (typeof c.mappingIdx === 'number') c.mappingIdx += off;
      if (wort && c.type === 'note' && c.syllable) { const erste = e === ents[S.a]; if (/\p{Lu}{2}|^\p{Lu}+$/u.test(c.syllable) && !/\p{Ll}/u.test(c.syllable.replace(/<[^>]*>/g, ''))) c.syllable = c.syllable.toLowerCase().replace(/^\P{L}*\p{L}/u, x => erste ? x.toUpperCase() : x); if (!gregVsCont(e)) wort = false; }
      return c; });
    off += schritt; return k;
  };
  S.verses.forEach((v, i) => {
    if (o.weg.has(i)) return;
    let l = ents.slice(v.from, v.to), lb = null; const n0 = l.findIndex(e => e.type === 'note');
    l = l.filter((e, k) => { if (e.type === 'linebreak' && k < n0) { lb = lb || e; return false; } return true; });
    const neu = i === 0 ? (o.nl === o.nl0 ? !!lb : o.nl) : o.nl === o.nl0 && !o.nl ? !!lb : o.nl;
    if (neu) out.push(lb || { type: 'linebreak', justify: true }); else if (!strich(letzter())) out.push({ type: 'divisio', div: '::' });
    out.push(...l); if (!strich(letzter())) out.push({ type: 'divisio', div: '::' });
    const c = v.cue, alt = c ? ents.slice(c.from, c.to) : [];
    if (o.mode === 'kurz') {
      if (c && c.k !== 'v' && o.t === o.t0) out.push(...alt);
      else { out.push({ type: 'textonly', text: o.t }); if (note && !wechsel) out.push({ type: 'raw', gabc: '(' + String(note.pitches[0]).toLowerCase().charAt(0) + '+)', label: 'Custos' }); }
    } else if (o.mode === 'voll') out.push(...(c && c.k === 'v' ? alt : ganz()));
  });
  const last = S.verses[S.verses.length - 1];
  return out.concat(ents.slice(last.cue ? last.cue.to : last.to).filter(e => e.type !== 'linebreak'));
}
