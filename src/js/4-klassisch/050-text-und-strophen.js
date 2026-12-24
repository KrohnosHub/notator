// ── Klassisch 5: Text und Strophen, auch «Text zuerst» ──────────────
// Schreibweise: «Tan-tum er-go»; «_» = Note ohne eigene Silbe. Gebundene Noten (Halte-/Bindebogen) überspringt das Verteilen selbst.
function klTextTokens(txt) {
  const out = []; let pre = '';
  String(txt || '').replace(/[\u2010\u2011]/g, '-').split(/\s+/).filter(Boolean).forEach(w => {
    if (/^(\d+\.|[℣℟]\.?|\*|†)$/.test(w) && w !== '_') { pre += w + ' '; return; }              // «1.» gehört zur folgenden Silbe
    if (/^-+$/.test(w)) { if (out.length && !/-$/.test(out[out.length - 1])) out[out.length - 1] += '-'; return; }
    const parts = w.split('-'); parts.forEach((s, i) => { if (!s) return; const more = i < parts.length - 1; if (/^_+$/.test(s)) { for (let k = 0; k < s.length; k++) out.push('_'); return; } out.push(pre + s + (more ? '-' : '')); pre = ''; });
  });
  if (pre && out.length) out[out.length - 1] = out[out.length - 1] + ' ' + pre.trim();
  return out;
}
function klTextOf(p, v, k) {
  const t = []; klSung(p, v).forEach(x => { const s = x.e.ly && x.e.ly[k]; if (s) t.push(s.replace(/\s+/g, ' ')); else if (!x.cont) t.push('_'); });
  while (t.length && t[t.length - 1] === '_') t.pop();
  const q = p.tq && p.tq[v] && p.tq[v][k]; if (q) t.push(...q);
  return t.map(s => (/-$/.test(s) ? s : s + ' ')).join('').trim();
}
// verteilt eine Strophe auf die Noten; was übrig bleibt, wartet auf die nächsten Noten
function klTextApply(p, v, k, txt) {
  const tok = klTextTokens(txt), l = klSung(p, v).filter(x => !x.cont), all = klSung(p, v);
  all.forEach(x => { if (x.e.ly) { x.e.ly[k] = ''; } });
  l.forEach((x, i) => { const s = tok[i]; if (s && s !== '_') { x.e.ly = Array.from({ length: Math.max(k + 1, (x.e.ly || []).length) }, (_, j) => (x.e.ly && x.e.ly[j]) || ''); x.e.ly[k] = s; } });
  all.forEach(x => { if (x.e.ly) { while (x.e.ly.length && !x.e.ly[x.e.ly.length - 1]) x.e.ly.pop(); if (!x.e.ly.length) delete x.e.ly; } });
  const rest = tok.slice(l.length);
  if (rest.length) { p.tq = p.tq || {}; p.tq[v] = p.tq[v] || []; while (p.tq[v].length < k) p.tq[v].push([]); p.tq[v][k] = rest; }
  else if (p.tq && p.tq[v]) { p.tq[v][k] = []; if (!p.tq[v].some(a => a && a.length)) delete p.tq[v]; if (!Object.keys(p.tq).length) delete p.tq; }
  return { notes: l.length, syl: tok.length };
}
function klTextDialog() {
  const p = klPart(), multi = kl.sc.voices.length > 1; klPopClose(); kl.sel = null;
  showModal('📝 Text' + (kl.sc.parts.length > 1 ? ' – Abschnitt ' + (kl.p + 1) : ''), 'Silben mit Bindestrich trennen («Tan-tum er-go»), «_» = Note ohne eigene Silbe. Steht mehr Text da als Noten, bekommt jede neu gesetzte Note die nächste Silbe.', []);
  const body = document.getElementById('modal-body'), bEl = document.getElementById('modal-btns'); bEl.style.flexDirection = ''; bEl.style.alignItems = '';
  const box = document.createElement('div'); box.className = 'kl-dlg'; body.appendChild(box); let v = kl.v, fields = [];
  const F = klSelectEl(kl.sc.voices.map((x, i) => [i, x.n]), v); if (multi) box.appendChild(klField('Stimme (der Text der Oberstimme genügt meist für alle)', F, 1));
  const wrap = document.createElement('div'); wrap.className = 'wide'; box.appendChild(wrap);
  const count = f => { const n = klSung(p, v).filter(x => !x.cont).length, s = klTextTokens(f.ta.value).length; f.info.textContent = s ? s + ' Silben auf ' + n + ' Noten' + (s > n ? ' – ' + (s - n) + ' warten auf neue Noten' : s < n && n ? ' – ' + (n - s) + ' Noten ohne Silbe' : ' ✓') : ''; };
  const add = (k, val) => {
    const d = document.createElement('div'), ta = document.createElement('textarea'), info = document.createElement('div'); ta.rows = 3; ta.value = val; ta.className = 'kl-ta'; ta.spellcheck = false; info.className = 'kl-info'; info.style.margin = '0 0 8px';
    d.append(klField(k + 1 + '. Strophe', ta, 1), info); wrap.appendChild(d); const f = { ta, info }; fields.push(f); ta.oninput = () => count(f); count(f); return f;
  };
  const fill = () => { wrap.textContent = ''; fields = []; let n = Math.max(1, klVerses(kl.sc)); if (p.tq && p.tq[v]) n = Math.max(n, p.tq[v].length); for (let k = 0; k < n; k++) add(k, klTextOf(p, v, k)); };
  const store = () => { klPush(); const r = fields.map((f, k) => klTextApply(p, v, k, f.ta.value)); return r; };
  F.onchange = () => { store(); v = +F.value; kl.v = v; fill(); }; fill();
  const b = (t, fn, css, ti) => { const x = document.createElement('button'); x.className = 'b'; x.textContent = t; if (css) x.style.cssText = css; if (ti) x.title = ti; x.onclick = fn; bEl.appendChild(x); };
  b('+ Strophe', () => { add(fields.length, '').ta.focus(); }, '', 'Weitere Strophe unter denselben Noten');
  b('Silben trennen (Latein)', () => fields.forEach(f => { f.ta.value = f.ta.value.split(/(\s+)/).map(w => /-|_|^\s*$|^\d+\.$/.test(w) ? w : ntPtSyllabify(w).join('-')).join(''); count(f); }), 'margin-right:auto', 'Trennt lateinische Wörter ohne Bindestrich; andere Sprachen bitte von Hand trennen');
  b('Übernehmen', () => { const r = store(); closeModal(); klChanged(); klToolbar(); const w = r.find(x => x.syl > x.notes); klGst(w ? 'Text übernommen – die restlichen Silben kommen mit den nächsten Noten.' : 'Text übernommen.'); }, 'background:#3d6b35;color:#fff;border-color:#3d6b35');
  b('Abbrechen', () => closeModal());
}
