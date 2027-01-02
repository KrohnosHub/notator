// ── Registrierung und Spielhinweise (Build 542, Wunsch Matthias 02.01.2027) ──
// Je Abschnitt ein Block zwischen Kopfzeile und erstem System (clCfg(i).reg / .hint), dazu kurze Hinweise über einer Silbe, z. B. ein
// Registerwechsel (clState.regAt[Silbenanker], gleicher Schlüssel wie die Zeilenumbrüche). Beides steht in der Orgelansicht, im PDF und im
// MusicXML. Die Felder fehlen, solange nichts eingetragen ist – gespeicherte Stücke gelten sonst als geändert.
const NT_REGS = 'notatorRegs';
const clRegTxt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f\u200b\u2060-\u2064]/g, '').slice(0, n);
// Hinweis im ABC-Text: dort haben " % \ eine eigene Bedeutung
const clHintClean = v => clRegTxt(v, 120).replace(/\s+/g, ' ').replace(/"/g, '″').replace(/%/g, '％').replace(/\\/g, '/').trim();
function clHintMap() { const o = {}, a = clState.regAt; if (a && typeof a === 'object') Object.keys(a).forEach(k => { const t = clHintClean(a[k]); if (t) o[k] = t; }); return o; }
function clHintAsk(key) {
  const alt = clHintMap()[key] || '', v = prompt('Hinweis über dieser Silbe, z. B. «+ Prinzipal 8′», «II», «ohne Pedal» (leer = entfernen):', alt);
  if (v === null) return;
  const o = Object.assign({}, clState.regAt), t = clHintClean(v); if (t) o[key] = t; else delete o[key];
  if (Object.keys(o).length) clState.regAt = o; else delete clState.regAt;
  clRender(); gregScheduleAutosave();
}

// Zeilen des Blocks: [{ b: 'Registrierung: ' | '', t }]
function clRegRows(i, breite) {
  const c = clCfg(i), rows = [];
  [['Registrierung: ', c.reg], ['', c.hint]].forEach(([b, txt]) => clRegTxt(txt, 1200).split(/\n/).map(x => x.trim()).filter(Boolean).forEach((z, n) => {
    const kopf = n ? '' : b; let w = null; try { w = gregWordWrap(kopf + z, "13px 'Palatino Linotype', Palatino, serif", breite); } catch (e) {}
    (w && w.length ? w : clWrapText(kopf + z, Math.max(20, Math.floor(breite / 6.5)))).forEach((t, m) => rows.push(!m && kopf && t.startsWith(kopf.trim()) ? { b: kopf, t: t.slice(kopf.trim().length).trim(), h: !b } : { b: '', t, h: !b }));
  }));
  return rows;
}
// Der Kopf rückt um die Blockhöhe nach oben, die Noten behalten ihre Koordinaten (wichtig für Notizen und Seitenumbrüche)
function clDrawReg(el) {
  const vis = clVisIdx();
  el.querySelectorAll('.cl-tune').forEach((d, ti) => {
    const svg = d.querySelector('svg'); if (!svg) return;
    svg.querySelectorAll('text.abcjs-annotation').forEach(a => clHintPlace(svg, a));
    const w = parseFloat(svg.getAttribute('width')) || svg.getBoundingClientRect().width, h = parseFloat(svg.getAttribute('height')) || svg.getBoundingClientRect().height, rows = clRegRows(vis[ti] || 0, w - 40);
    if (!rows.length) return;
    const Z = 17, bh = rows.length * Z + 8, vb = svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.height ? svg.viewBox.baseVal : { y: 0, width: w, height: h }, top = vb.y, meta = svg.querySelector('g.abcjs-meta-top');
    let unten = top + 4;
    if (meta) try { const b = meta.getBBox(), m = /translate\(0,\s*(-?[\d.]+)\)/.exec(meta.getAttribute('transform') || ''), dy = m ? +m[1] : 0; if (b.height) { unten = b.y + b.height + dy; meta.setAttribute('transform', 'translate(0,' + (dy - bh) + ')'); } } catch (e) {}
    svg.setAttribute('viewBox', '0 ' + (top - bh) + ' ' + vb.width + ' ' + (vb.height + bh)); svg.setAttribute('width', w); svg.setAttribute('height', h + bh);
    const t = document.createElementNS(CL_SVGNS, 'text'); t.setAttribute('class', 'cl-reg'); t.setAttribute('stroke', 'none'); t.setAttribute('fill', '#000'); t.setAttribute('font-family', "'Palatino Linotype', Palatino, serif"); t.setAttribute('font-size', '13');
    rows.forEach((r, n) => {
      const sp = (txt, att) => { const s = document.createElementNS(CL_SVGNS, 'tspan'); s.textContent = txt; Object.keys(att).forEach(k => s.setAttribute(k, att[k])); t.appendChild(s); };
      const pos = { x: 12, y: unten - bh + Z * (n + 1) };
      if (r.b) { sp(r.b.trim() + '\u00a0', Object.assign({ 'font-weight': 'bold' }, pos)); sp(r.t, {}); } else sp(r.t, Object.assign(r.h ? { 'font-style': 'italic' } : {}, pos));
    });
    if (!clUi().view) { t.style.cursor = 'pointer'; t.addEventListener('click', () => { clSel = vis[ti] || 0; clRegDialog(); }); }
    svg.appendChild(t);
  });
}
// Hinweis über der Note: schräg, am Zeilenende nach links gerückt statt abgeschnitten
function clHintPlace(svg, a) {
  if ((a.textContent || '').indexOf(CL_MARK_REG) < 0) return;
  (a.querySelector('tspan') ? a.querySelectorAll('tspan') : [a]).forEach(s => { s.textContent = s.textContent.split(CL_MARK_REG).join(''); });
  a.classList.add('cl-hint'); a.setAttribute('font-style', 'italic'); a.setAttribute('font-weight', 'bold'); a.setAttribute('font-size', '14');
  const auf = n => { if (n.hasAttribute('y')) n.setAttribute('y', parseFloat(n.getAttribute('y')) - 5); }; auf(a); a.querySelectorAll('tspan').forEach(auf);   // abcjs setzt den Text bis an die Bindebögen
  const w = (svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width) || parseFloat(svg.getAttribute('width')) || 0; let b = null; try { b = a.getBBox(); } catch (e) {}
  const x = b && (b.x + b.width > w - 6 ? Math.max(4, w - 6 - b.width) : b.x);
  if (b && w) { a.setAttribute('text-anchor', 'start'); a.setAttribute('x', x); a.querySelectorAll('tspan').forEach(s => { if (s.hasAttribute('x')) s.setAttribute('x', x); }); }
}

const clRegLast = () => { try { const a = JSON.parse(localStorage.getItem(NT_REGS) || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string' && x.trim()).slice(0, 12) : []; } catch (e) { return []; } };
function clRegDialog() {
  const c = clCfg(clSel), n = clSecCount(), el = (t, css, txt) => { const e = document.createElement(t); if (css) e.style.cssText = css; if (txt) e.textContent = txt; return e; };
  const feld = (titel, wert, zeilen, platz) => { const l = el('label', 'display:block;font-size:12px;margin:8px 0 0;color:var(--ink2)', titel), t = el('textarea', 'display:block;width:100%;box-sizing:border-box;font-size:14px;line-height:1.35;padding:5px;margin-top:2px;resize:vertical'); t.rows = zeilen; t.maxLength = 1200; t.placeholder = platz; t.value = clRegTxt(wert, 1200); l.appendChild(t); return [l, t]; };
  const [l1, reg] = feld('Registrierung (eine Zeile je Werk)', c.reg, 3, 'HW: Gedackt 8′, Flöte 4′\nPedal: Subbass 16′, Koppel HW'), [l2, hint] = feld('Spielhinweise', c.hint, 2, 'z. B. «Intonation ohne Orgel, ab * begleiten»');
  reg.id = 'cl-reg-t'; hint.id = 'cl-reg-h';
  const setz = t => { const a = reg.selectionStart, v = reg.value, vor = v.slice(0, a), leer = !vor || /[\s\n]$/.test(vor) ? '' : /:$/.test(vor) ? ' ' : /:$/.test(t) ? '\n' : ', '; reg.value = vor + leer + t + v.slice(reg.selectionEnd); reg.focus(); reg.selectionStart = reg.selectionEnd = (vor + leer + t).length; };
  const chips = el('div', 'display:flex;flex-wrap:wrap;gap:4px;margin-top:5px');
  ['HW:', 'SW:', 'Pedal:', 'Gedackt 8′', 'Flöte 8′', 'Salicional 8′', 'Prinzipal 8′', 'Flöte 4′', 'Oktave 4′', 'Subbass 16′', 'Oktavbass 8′', 'Koppel'].forEach(t => { const b = el('button', 'font-size:12px;padding:3px 7px', t); b.className = 'b'; b.type = 'button'; b.onclick = () => setz(t); chips.appendChild(b); });
  const body = [el('p', 'font-size:12px;color:var(--ink2);margin:0', 'Steht unter der Kopfzeile der Orgelfassung, am Bildschirm und im PDF.' + (n > 1 ? ' Gilt für Abschnitt ' + (clSel + 1) + '.' : '') + ' Einen Registerwechsel mitten im Stück setzt du mit einem Klick auf die Note.'), l1, chips], last = clRegLast().filter(x => x !== reg.value);
  if (last.length) { const s = el('select', 'width:100%;margin-top:6px;font-size:12px'); s.className = 'b'; s.appendChild(new Option('Zuletzt verwendet …', '')); last.forEach((x, i) => s.appendChild(new Option(x.replace(/\n/g, ' | ').slice(0, 90), i))); s.onchange = () => { if (s.value !== '') reg.value = last[+s.value]; s.value = ''; }; body.push(s); }
  body.push(l2); let alle = null;
  if (n > 1) { const l = el('label', 'display:flex;gap:6px;align-items:center;font-size:12px;margin-top:8px;color:var(--ink2)'); alle = el('input'); alle.type = 'checkbox'; l.append(alle, 'für alle ' + n + ' Abschnitte übernehmen'); body.push(l); }
  const ablegen = (r, h) => {
    for (let i = alle && alle.checked ? 0 : clSel; i <= (alle && alle.checked ? n - 1 : clSel); i++) { const q = clCfg(i); if (r) q.reg = r; else delete q.reg; if (h) q.hint = h; else delete q.hint; }
    if (r) try { localStorage.setItem(NT_REGS, JSON.stringify([r].concat(clRegLast().filter(x => x !== r)).slice(0, 12))); } catch (e) {}
    closeModal(); clRender(); gregScheduleAutosave();
  };
  showModal('🎛 Registrierung und Spielhinweise', '', [{ label: '✓ Übernehmen', fn: () => ablegen(reg.value.trim(), hint.value.trim()) }].concat(c.reg || c.hint ? [{ label: 'Entfernen', fn: () => ablegen('', '') }] : [], [{ label: 'Abbrechen', fn: closeModal }]));
  document.getElementById('modal-body').replaceChildren(...body); reg.focus();
}
