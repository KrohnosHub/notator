// ── Klassisch 5: Text und Strophen, auch «Text zuerst» ──────────────
// «}» vor einem Wort (1. Strophe) = ab hier gemeinsamer Text aller Strophen.
// Schreibweise: «Tan-tum er-go»; «_» = Note ohne eigene Silbe; «[aus der Jungfrau]» = mehrere Wörter auf einer Note (Rezitationston). Gebundene Noten (Halte-/Bindebogen) überspringt das Verteilen selbst.
function klTextTokens(txt) {
  const out = []; let pre = '';
  String(txt || '').replace(/[\u2010\u2011]/g, '-').split(/(\[[^\]]*\]-?)|\s+/).filter(Boolean).forEach(w => {
    if (w[0] === '[' && /\]-?$/.test(w)) { const x = w.replace(/^\[|\](-?)$/g, '$1').replace(/\s+/g, ' ').trim(); if (x) { out.push(pre + x); pre = ''; } return; }
    if (w[0] === '}') { pre = '} ' + pre; w = w.slice(1); if (!w) return; }
    if (/^(\d+\.|[℣℟]\.?|\*|†)$/.test(w) && w !== '_') { pre += w + ' '; return; }              // «1.» gehört zur folgenden Silbe
    if (/^-+$/.test(w)) { if (out.length && !/-$/.test(out[out.length - 1])) out[out.length - 1] += '-'; return; }
    const parts = w.split('-'); parts.forEach((s, i) => { if (!s) return; const more = i < parts.length - 1; if (/^_+$/.test(s)) { for (let k = 0; k < s.length; k++) out.push('_'); return; } out.push(pre + s + (more ? '-' : '')); pre = ''; });
  });
  if (pre && pre[0] !== '}' && out.length) out[out.length - 1] = out[out.length - 1] + ' ' + pre.trim();
  return out;
}
// Silbe, wie sie eingegeben wird: mehrere Wörter in eckigen Klammern
function klSylShow(s) { s = String(s || '').replace(/\s+/g, ' ').trim(); const q = klSylParts(s); return q.rec ? (q.pre ? q.pre + ' ' : '') + '[' + q.main + ']' + (q.hy ? '-' : '') + (q.suf ? ' ' + q.suf : '') : s; }
const klSylRead = s => String(s || '').replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim();
const klGemOhne = s => String(s).replace(/^\}\s*/, '');
function klTextOf(p, v, k) {
  const t = []; klSung(p, v).forEach(x => { const s = x.e.ly && x.e.ly[k]; if (s) t.push((x.e.ga && !k ? '} ' : '') + klSylShow(s)); else if (!x.cont) t.push('_'); });
  while (t.length && t[t.length - 1] === '_') t.pop();
  const q = p.tq && p.tq[v] && p.tq[v][k]; if (q) t.push(...q.map(klSylShow));
  return t.map(s => (/-$/.test(s) ? s : s + ' ')).join('').trim();
}
// verteilt eine Strophe auf die Noten; was übrig bleibt, wartet auf die nächsten Noten
function klTextApply(p, v, k, txt) {
  const tok = klTextTokens(txt), l = klSung(p, v).filter(x => !x.cont), all = klSung(p, v);
  all.forEach(x => { if (!k) delete x.e.ga; if (x.e.ly) { x.e.ly[k] = ''; } });
  l.forEach((x, i) => { const s = tok[i]; if (s && s !== '_') { x.e.ly = Array.from({ length: Math.max(k + 1, (x.e.ly || []).length) }, (_, j) => (x.e.ly && x.e.ly[j]) || ''); x.e.ly[k] = klGemOhne(s); if (!k && s[0] === '}') x.e.ga = 1; } });
  all.forEach(x => { if (x.e.ly) { while (x.e.ly.length && !x.e.ly[x.e.ly.length - 1]) x.e.ly.pop(); if (!x.e.ly.length) delete x.e.ly; } });
  const rest = tok.slice(l.length);
  if (rest.length) { p.tq = p.tq || {}; p.tq[v] = p.tq[v] || []; while (p.tq[v].length < k) p.tq[v].push([]); p.tq[v][k] = rest; }
  else if (p.tq && p.tq[v]) { p.tq[v][k] = []; if (!p.tq[v].some(a => a && a.length)) delete p.tq[v]; if (!Object.keys(p.tq).length) delete p.tq; }
  return { notes: l.length, syl: tok.length };
}
// Textfenster: alle Textspuren des Abschnitts. at: { v, k } springt zu dieser Spur
function klTextDialog(at) {
  const p = klPart(), sc = kl.sc, multi = sc.voices.length > 1, AT = klAtNames(sc); klPopClose(); kl.sel = null; klOverlay();
  showModal('📝 Text' + (sc.parts.length > 1 ? ' – Abschnitt ' + (kl.p + 1) : ''), 'Silben mit Bindestrich trennen («Tan-tum er-go»). «_» = Note ohne eigene Silbe. «[aus der Jungfrau]» = mehrere Wörter auf einer Note. «}» vor einem Wort in der 1. Strophe = ab hier singen alle Strophen denselben Text. Steht mehr Text da als Noten, bekommt jede neu gesetzte Note die nächste Silbe.', []);
  const body = document.getElementById('modal-body'), bEl = document.getElementById('modal-btns'); bEl.style.flexDirection = ''; bEl.style.alignItems = '';
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  const F = [];                                                       // { v, k, ov, ok (Herkunft), ta, pos, it }
  const box = el('div', 'kl-dlg kl-txd'); body.appendChild(box);
  // übliche Anordnungen
  let pre = null; if (multi) {
    pre = el('div', 'wide kl-pre'); pre.appendChild(el('span', '', 'Anordnung:')); box.appendChild(pre);
    const setAll = list => F.forEach(f => { f.pos.value = list[f.vs.value]; });
    const one = klBtn('Ein Text für alle', klTwo(sc) ? 'Text der Oberstimme in der Mitte zwischen den Systemen' : 'Text unter den Noten', () => { F.filter(f => !f.ta.value.trim()).forEach(f => { if (F.length > 1) { F.splice(F.indexOf(f), 1); f.d.remove(); } }); setAll(klAtSingle(sc)); }), own = klBtn('Jede Stimme eigener Text', '', () => {
      const l = klAtOwn(sc); sc.voices.forEach((_, v) => { if (!F.some(f => +f.vs.value === v)) add(v, freeK(v), '', null); }); setAll(l); sort();
    }); own.title = sc.voices.map((v, i) => v.n + ' ' + AT[klAtOwn(sc)[i]]).join(', '); pre.append(one, own);
  }
  const wrap = el('div', 'wide'); box.appendChild(wrap);
  const used = v => F.filter(f => +f.vs.value === v).map(f => f.k), freeK = v => { let k = 0; const u = used(v); while (u.indexOf(k) >= 0) k++; return k; };
  const count = f => { const v = +f.vs.value, n = klSung(p, v).filter(x => !x.cont).length, s = klTextTokens(f.ta.value).length; f.info.textContent = s ? s + ' Silben auf ' + n + ' Noten' + (s > n ? ' – ' + (s - n) + ' warten auf neue Noten' : s < n && n ? ' – ' + (n - s) + ' Noten ohne Silbe' : ' ✓') : 'leer'; };
  const head = () => F.forEach(f => { const v = +f.vs.value; f.name.textContent = (multi ? '' : 'Text · ') + (f.k + 1) + '. Strophe'; f.d.style.setProperty('--klc', KL_COL[v]); });
  const sort = () => { F.sort((a, b) => a.vs.value - b.vs.value || a.k - b.k); F.forEach(f => wrap.appendChild(f.d)); head(); };
  const add = (v, k, val, src) => {
    const f = { k, src }, d = f.d = el('div', 'kl-tr'), h = el('div', 'kl-trh'); f.name = el('b');
    f.vs = klSelectEl(sc.voices.map((x, i) => [i, x.n]), v); f.vs.title = 'Stimme, deren Noten die Silben bekommen'; f.pos = klSelectEl(Object.keys(AT).map(a => [a, AT[a]]), klTextAt(sc, v, k)); f.pos.title = 'Lage dieser Textspur'; f.pos.className = 'kl-pos';
    f.it = klBtn('kursiv', 'Diese Textspur kursiv setzen (z. B. Übersetzung, Echo)', () => f.it.classList.toggle('on2'), klTextIt(sc, v, k) ? 'on2' : ''); f.it.style.fontStyle = 'italic';
    const x = klBtn('🗑', 'Diese Textspur in diesem Abschnitt löschen', () => { if (f.ta.value.trim() && !confirm('Diesen Text löschen?')) return; F.splice(F.indexOf(f), 1); d.remove(); if (!F.length) add(kl.v, 0, '', null); head(); });
    if (multi) h.appendChild(f.vs); h.append(f.name, f.pos, f.it, x);
    f.vs.onchange = () => { const nv = +f.vs.value; f.k = -1; f.k = freeK(nv); f.pos.value = klTextAt(sc, nv, f.k); count(f); sort(); };
    f.ta = el('textarea', 'kl-ta'); f.ta.rows = 3; f.ta.value = val; f.ta.spellcheck = false; f.ta.placeholder = 'Text …'; f.info = el('div', 'kl-info'); f.ta.oninput = () => count(f); f.ta.onfocus = () => { F.cur = f; };
    d.append(h, f.ta, f.info); wrap.appendChild(d); F.push(f); count(f); head(); return f;
  };
  sc.voices.forEach((_, v) => { const n = klVersesOf(sc, v); for (let k = 0; k < n; k++) { const t = klTextOf(p, v, k); if (t || (at && at.v === v && at.k === k) || (!at && v === kl.v && k === 0 && !klTextAny(p, v))) add(v, k, t, v + '.' + k); } });
  if (!F.length) add(kl.v, 0, '', null);
  const more = el('div', 'wide kl-pre'); box.appendChild(more);
  more.append(klBtn('+ Strophe', 'Weitere Strophe unter denselben Noten, gleiche Stimme', () => { const c = F.cur && F.indexOf(F.cur) >= 0 ? F.cur : F[F.length - 1], v = +c.vs.value, f = add(v, freeK(v), '', null); f.pos.value = c.pos.value; sort(); f.ta.focus(); }));
  if (multi) more.append(klBtn('+ Textspur für andere Stimme', 'Eigener Text für eine weitere Stimme, z. B. wenn Tenor und Bass etwas anderes singen', () => { let v = sc.voices.findIndex((_, i) => !used(i).length); if (v < 0) v = 0; const f = add(v, freeK(v), '', null), own = klAtOwn(sc); f.pos.value = f.k ? klTextAt(sc, v, 0) : own[v]; sort(); f.ta.focus(); }));
  more.append(klBtn('Silben trennen (Latein)', 'Trennt lateinische Wörter ohne Bindestrich; andere Sprachen bitte von Hand trennen', () => F.forEach(f => { f.ta.value = f.ta.value.split(/(\[[^\]]*\]-?|\s+)/).map(w => /-|_|^\s*$|^\d+\.$|^\[/.test(w) ? w : ntPtSyllabify(w).join('-')).join(''); count(f); })));
  if (sc.blatt) more.append(klBtn('📄 Vom Blatt lesen …', 'Liedtext, Akkorde und Vortragsangaben des gelesenen Blatts per KI abschreiben und verteilen (ersetzt den Text im ganzen Stück)', () => { closeModal(); klTextLesenDialog(); }));
  const b = (t, fn, css) => { const x = document.createElement('button'); x.className = 'b'; x.textContent = t; if (css) x.style.cssText = css; x.onclick = fn; bEl.appendChild(x); };
  b('Übernehmen', () => {
    klPush(); const res = [];
    // zuerst alles leeren, dann setzen: Spuren können die Stimme gewechselt haben
    sc.voices.forEach((_, v) => { const n = klVersesOf(sc, v); for (let k = 0; k < n; k++) klTextApply(p, v, k, ''); });
    F.forEach(f => { const v = +f.vs.value; res.push(klTextApply(p, v, f.k, f.ta.value)); });
    const def = JSON.parse(JSON.stringify(sc.tx || {})); F.slice().sort((a, b) => a.k - b.k).forEach(f => { const v = +f.vs.value; klTextSet(sc, v, f.k, { at: '', it: f.it.classList.contains('on2') ? 1 : 0 }); if (klTextAt(sc, v, f.k) !== f.pos.value) klTextSet(sc, v, f.k, { at: f.pos.value }); });
    // Strophen anderer Abschnitte behalten ihre Lage, auch wenn sie hier nicht vorkommen
    sc.voices.forEach((_, v) => { for (let k = 1; k < 12; k++) { const o = def[v + '.' + k] || {}, was = o.at || (def[v + '.0'] || {}).at; if (F.some(f => +f.vs.value === v && f.k === k) || !klTextUsed(sc, v, k)) continue; if (was && klTextAt(sc, v, k) !== was) klTextSet(sc, v, k, { at: was }); } });
    closeModal(); klChanged(); klToolbar(); klGst(res.some(x => x.syl > x.notes) ? 'Text übernommen – die restlichen Silben kommen mit den nächsten Noten.' : 'Text übernommen.');
  }, 'background:#3d6b35;color:#fff;border-color:#3d6b35');
  b('Abbrechen', () => closeModal());
  sort(); const f = (at && F.find(x => +x.vs.value === at.v && x.k === at.k)) || null; if (f) { F.cur = f; f.ta.focus(); f.d.scrollIntoView({ block: 'nearest' }); }
}
const klTextAny = (p, v) => !!klTextOf(p, v, 0) || klSung(p, v).some(x => x.e.ly);
const klTextUsed = (sc, v, k) => sc.parts.some(p => p.ms.some(m => m.v[v].some(e => e.ly && e.ly[k])) || !!(p.tq && p.tq[v] && p.tq[v][k] && p.tq[v][k].length));
// Menü «Lage» für alle Strophen einer Stimme
function klTextAtMenu(btn, v) {
  const AT = klAtNames(kl.sc), cur = klTextAt(kl.sc, v, 0);
  klMenu(btn, 'kl-at-menu', Object.keys(AT).map(a => [(a === cur ? '✓ ' : '') + 'Text ' + AT[a], '', () => klTextPlace(v, null, a)]).concat([null, ['Alle Textspuren …', 'Text, Strophen und Lage je Spur', () => klTextDialog({ v, k: 0 })]]));
}
// Lage setzen (k = null: alle Strophen der Stimme)
function klTextPlace(v, k, at) { klPush(); if (k == null) klTextVoiceAt(kl.sc, v, at); else klTextSet(kl.sc, v, k, { at }); klChanged(); klPopRefresh(); klGst('Text ' + klVName(v) + (k ? ', ' + (k + 1) + '. Strophe' : '') + ': ' + klAtNames(kl.sc)[klTextAt(kl.sc, v, k || 0)] + '.'); }
