// ── Notiz frei gestalten (Build 510, Wunsch Matthias) ───────────────
// Gilt für Notizen im Choral und in der Orgel. `text` bleibt der reine Text (mit «\n»); die Gestaltung steht in
// `rich` = Zeilen aus Stücken {t: Text, b/i/u: 1, s: Schriftgrösse, c: '#rrggbb'} und `al` = 'm' | 'r' (sonst links).
// Ohne `rich` (ältere Notizen, «⚠ prüfen») gilt die Vorgabe d = {s, c, i, b} der jeweiligen Ansicht.
const NT_NOTE_GREG = { s: 14, c: '#8b4513', i: 1, f: "'Crimson Text', 'Palatino Linotype', Georgia, serif" };
const NT_NOTE_PRUEF = Object.assign({}, NT_NOTE_GREG, { s: 15, c: '#c0281e', i: 0, b: 1 });
const NT_NOTE_ORG = { s: 14, c: '#7a3b1e', i: 1, f: '"Palatino Linotype", Palatino, serif' };
const NT_NOTE_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48];
const NT_NOTE_COLORS = [['', 'wie Notiz (braun)'], ['#000000', 'schwarz'], ['#c0281e', 'rot'], ['#1f4e9c', 'blau'], ['#2f6b2f', 'grün'], ['#777777', 'grau']];

// Zeilen einer Notiz, bereinigt (Notizen kommen auch aus Links und fremden Dateien)
function ntNoteLines(o, d) {
  const size = s => typeof s === 'number' && isFinite(s) ? Math.min(72, Math.max(6, Math.round(s))) : 0;
  if (Array.isArray(o.rich) && o.rich.length) return o.rich.map(l => (Array.isArray(l) ? l : []).filter(r => r && typeof r === 'object' && r.t != null && r.t !== '').map(r => {
    const x = { t: String(r.t) }; if (r.b) x.b = 1; if (r.i) x.i = 1; if (r.u) x.u = 1;
    if (size(r.s)) x.s = size(r.s); if (/^#[0-9a-f]{6}$/i.test(String(r.c || ''))) x.c = String(r.c).toLowerCase(); return x; }));
  return String(o.text == null ? '' : o.text).split('\n').map(t => { if (!t) return []; const x = { t }; if (d.b) x.b = 1; if (d.i) x.i = 1; if (size(o.size) && size(o.size) !== d.s) x.s = size(o.size); return [x]; });
}
const _ntNoteCv = document.createElement('canvas').getContext('2d');
function ntNoteWidth(line, d) {
  return line.reduce((w, r) => { _ntNoteCv.font = (r.i ? 'italic ' : '') + (r.b ? 'bold ' : '') + (r.s || d.s) + 'px ' + d.f; return w + _ntNoteCv.measureText(r.t).width; }, 0);
}
// füllt ein SVG-<text>; linker Rand und Grundlinie der ersten Zeile = x/y des Elements
function ntNoteFill(el, o, d) {
  const NS = 'http://www.w3.org/2000/svg', x = parseFloat(el.getAttribute('x')) || 0, lines = ntNoteLines(o, d), W = lines.map(l => ntNoteWidth(l, d)), max = Math.max(0, ...W);
  el.textContent = '';
  el.setAttribute('font-family', d.f); el.setAttribute('font-size', d.s); el.setAttribute('fill', d.c); el.setAttribute('font-style', 'normal'); el.setAttribute('font-weight', 'normal');
  el.style.whiteSpace = 'pre';
  let dy = 0;
  lines.forEach((l, k) => {
    dy += k ? 1.2 * Math.max(...(l.length ? l.map(r => r.s || d.s) : [d.s])) : 0;
    if (!l.length) return;   // Leerzeile: nur Abstand
    const off = o.al === 'm' ? (max - W[k]) / 2 : o.al === 'r' ? max - W[k] : 0;
    l.forEach((r, j) => {
      const s = document.createElementNS(NS, 'tspan');
      if (!j) { s.setAttribute('data-off', off.toFixed(2)); s.setAttribute('x', (x + off).toFixed(2)); if (dy) { s.setAttribute('dy', dy.toFixed(2)); dy = 0; } }
      if (r.b) s.setAttribute('font-weight', 'bold'); if (r.i) s.setAttribute('font-style', 'italic'); if (r.u) s.setAttribute('text-decoration', 'underline');
      if (r.s) s.setAttribute('font-size', r.s); if (r.c) s.setAttribute('fill', r.c);
      s.textContent = r.t; el.appendChild(s);
    });
  });
}
function ntNoteMove(el, x, y) {
  el.setAttribute('x', (+x).toFixed(2)); el.setAttribute('y', (+y).toFixed(2));
  el.querySelectorAll('tspan[data-off]').forEach(s => s.setAttribute('x', (+x + parseFloat(s.getAttribute('data-off'))).toFixed(2)));
}

// Inhalt des Schreibfelds → Zeilen
function ntNoteParse(box, d) {
  const lines = [[]]; let offen = false;
  const hex = c => { const m = /^rgba?\((\d+), *(\d+), *(\d+)/.exec(c); return m ? '#' + [1, 2, 3].map(k => (+m[k]).toString(16).padStart(2, '0')).join('') : ''; };
  const text = (t, el, u) => t.replace(/\u00a0/g, ' ').split('\n').forEach((s, k) => {
    if (k) lines.push([]); if (!s) return;
    const cs = getComputedStyle(el), r = { t: s };
    if (parseInt(cs.fontWeight, 10) >= 600) r.b = 1; if (cs.fontStyle === 'italic') r.i = 1; if (u) r.u = 1;
    const g = Math.round(parseFloat(cs.fontSize)); if (g && g !== d.s) r.s = g;
    const c = hex(cs.color); if (c && c !== d.c) r.c = c;
    const l = lines[lines.length - 1], v = l[l.length - 1];
    if (v && v.b === r.b && v.i === r.i && v.u === r.u && v.s === r.s && v.c === r.c) v.t += s; else l.push(r);
  });
  const lauf = (n, u) => n.childNodes.forEach(k => {
    if (k.nodeType === 3) { if (k.data) { if (offen === 'zu') lines.push([]); text(k.data, n, u); offen = true; } }
    else if (k.nodeType === 1) {
      if (k.tagName === 'BR') { if (offen === 'zu') { lines.push([]); offen = true; } let e = k; while (!e.nextSibling && e.parentNode !== box && !/^(DIV|P)$/.test(e.parentNode.tagName)) e = e.parentNode; if (e.nextSibling) { lines.push([]); offen = true; } return; }   // <br> am Ende eines Absatzes ist nur sein Platzhalter
      const block = /^(DIV|P|LI|UL|OL|H\d|BLOCKQUOTE)$/.test(k.tagName);
      if (block) { if (offen) lines.push([]); offen = false; }
      lauf(k, u || /underline/.test(getComputedStyle(k).textDecorationLine));
      if (block) offen = 'zu';
    }
  });
  lauf(box, false);
  while (lines.length > 1 && !lines[lines.length - 1].some(r => r.t.trim())) lines.pop();
  return lines;
}
function ntNoteBuild(box, lines, d) {
  box.replaceChildren(...lines.map(l => {
    const z = document.createElement('div');
    l.forEach(r => { const s = document.createElement('span'); s.textContent = r.t; if (r.b) s.style.fontWeight = 'bold'; if (r.i) s.style.fontStyle = 'italic'; if (r.u) s.style.textDecoration = 'underline'; if (r.s) s.style.fontSize = r.s + 'px'; if (r.c) s.style.color = r.c; z.appendChild(s); });
    if (!l.length) z.appendChild(document.createElement('br'));
    return z;
  }));
}

// Dialog. o = Notiz oder null (neu); fertig(daten | null): {text, rich, al} oder null = löschen
function ntNoteEditor(o, d, fertig) {
  const alt = o ? ntNoteLines(o, d) : null; let al = o && /^[mr]$/.test(o.al) ? o.al : 'l'; const al0 = al;
  const box = document.createElement('div'), bar = document.createElement('div'), tip = document.createElement('p');
  const lesen = () => ntNoteParse(box, d);
  const speichern = () => {
    const rich = lesen(), text = rich.map(l => l.map(r => r.t).join('')).join('\n');
    if (!text.trim()) { closeModal(); if (o) fertig(null); return; }
    closeModal();
    if (alt && al === al0 && JSON.stringify(alt) === JSON.stringify(rich)) return;   // nichts geändert
    fertig({ text, rich, al: al === 'l' ? undefined : al });
  };
  showModal(o ? 'Notiz bearbeiten' : 'Neue Notiz', '', [{ label: '✓ Übernehmen', fn: speichern }].concat(o ? [{ label: '🗑 Löschen', fn: () => { closeModal(); fertig(null); } }] : [], [{ label: 'Abbrechen', fn: closeModal }]));
  bar.className = 'nt-note-bar'; box.className = 'nt-note-box'; box.id = 'nt-note-box'; box.contentEditable = 'true'; box.setAttribute('role', 'textbox'); box.setAttribute('aria-multiline', 'true'); box.setAttribute('aria-label', 'Text der Notiz');
  box.style.fontFamily = d.f; box.style.fontSize = d.s + 'px'; box.style.color = d.c;
  tip.className = 'nt-note-tip'; tip.textContent = 'Enter = neue Zeile. Markierter Text wird einzeln formatiert, ohne Markierung die ganze Notiz.';
  ntNoteBuild(box, alt && alt.length ? alt : [[]], d);
  if (!o && d.i) { box.firstChild.style.fontStyle = 'italic'; }
  const sel = () => { const s = window.getSelection(); return s.rangeCount && box.contains(s.anchorNode) && box.contains(s.focusNode) ? s : null; };
  // auf Markierung oder ganze Notiz anwenden
  const auf = fn => {
    box.focus(); let s = sel(), r0 = null;
    if (!s || s.isCollapsed) { r0 = s ? [s.anchorNode, s.anchorOffset] : null; s = window.getSelection(); if (box.textContent) s.selectAllChildren(box); }
    document.execCommand('styleWithCSS', false, true); fn(); zeigen();
    if (r0) { try { if (box.contains(r0[0])) s.collapse(r0[0], r0[1]); else { s.selectAllChildren(box); s.collapseToEnd(); } } catch (e) {} }
  };
  const erster = () => { const s = sel(); if (!s) return box.querySelector('span') || box; let n = s.getRangeAt(0).startContainer; if (n.nodeType === 3 && s.getRangeAt(0).startOffset === n.length && !s.isCollapsed) { const w = document.createTreeWalker(box, 4); w.currentNode = n; n = w.nextNode() || n; } return n.nodeType === 1 ? (n.querySelector && n.querySelector('span,font')) || n : n.parentElement; };
  const groesse = px => auf(() => {
    if (!box.textContent) { box.firstChild && box.firstChild.style && (box.firstChild.style.fontSize = px + 'px'); return; }
    document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, '7');
    const neu = [...box.querySelectorAll('font[size="7"]')], s = window.getSelection();
    const sp = neu.map(f => { const x = document.createElement('span'); x.style.fontSize = px + 'px'; while (f.firstChild) x.appendChild(f.firstChild); x.querySelectorAll('[style]').forEach(k => { k.style.fontSize = ''; }); f.replaceWith(x); return x; });
    if (sp.length) { const r = document.createRange(); r.setStartBefore(sp[0]); r.setEndAfter(sp[sp.length - 1]); s.removeAllRanges(); s.addRange(r); }
  });
  const jetzt = () => Math.round(parseFloat(getComputedStyle(erster()).fontSize)) || d.s;
  const knopf = (txt, titel, fn, stil) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'b'; b.textContent = txt; b.title = titel; b.setAttribute('aria-label', titel); if (stil) b.style.cssText = stil; b.addEventListener('pointerdown', e => e.preventDefault()); b.addEventListener('mousedown', e => e.preventDefault()); b.onclick = fn; bar.appendChild(b); return b; };
  const naechste = (g, auf) => auf ? NT_NOTE_SIZES.find(x => x > g) || Math.max(g, NT_NOTE_SIZES[NT_NOTE_SIZES.length - 1]) : [...NT_NOTE_SIZES].reverse().find(x => x < g) || Math.min(g, NT_NOTE_SIZES[0]);
  // ohne Markierung: jedes Stück eine Stufe grösser/kleiner (Grössenverhältnisse bleiben)
  const stufe = auf => { const s = sel(); if ((s && !s.isCollapsed) || !box.textContent) { groesse(naechste(jetzt(), auf)); return; }
    ntNoteBuild(box, lesen().map(l => l.map(r => Object.assign(r, { s: naechste(r.s || d.s, auf) }))), d); box.focus(); const q = window.getSelection(); q.selectAllChildren(box); q.collapseToEnd(); zeigen(); };
  knopf('A−', 'Schrift kleiner', () => stufe(false));
  const zahl = document.createElement('span'); zahl.className = 'nt-note-size'; zahl.id = 'nt-note-size'; bar.appendChild(zahl);
  knopf('A+', 'Schrift grösser', () => stufe(true));
  const bB = knopf('F', 'Fett', () => auf(() => document.execCommand('bold')), 'font-weight:bold'), bI = knopf('K', 'Kursiv', () => auf(() => document.execCommand('italic')), 'font-style:italic'), bU = knopf('U', 'Unterstrichen', () => auf(() => document.execCommand('underline')), 'text-decoration:underline');
  const alK = [['l', '⇤', 'Linksbündig'], ['m', '↔', 'Zentriert'], ['r', '⇥', 'Rechtsbündig']].map(a => [a[0], knopf(a[1], a[2], () => { al = a[0]; zeigen(); })]);
  NT_NOTE_COLORS.forEach(c => { const k = knopf('', 'Farbe ' + c[1], () => auf(() => document.execCommand('foreColor', false, c[0] || d.c))); k.classList.add('nt-note-col'); k.style.background = c[0] || d.c; });
  function zeigen() {
    const cs = getComputedStyle(erster()); zahl.textContent = jetzt();
    let u = false; for (let n = erster(); n && n !== box; n = n.parentElement) if (/underline/.test(getComputedStyle(n).textDecorationLine)) u = true;
    bB.classList.toggle('on', parseInt(cs.fontWeight, 10) >= 600); bI.classList.toggle('on', cs.fontStyle === 'italic'); bU.classList.toggle('on', u);
    alK.forEach(a => a[1].classList.toggle('on', a[0] === al)); box.style.textAlign = al === 'm' ? 'center' : al === 'r' ? 'right' : 'left';
  }
  box.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData && e.clipboardData.getData('text/plain')) || ''); });   // nur Text, keine fremde Formatierung
  box.addEventListener('drop', e => e.preventDefault());
  box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); speichern(); } if (e.key === 'Escape') { e.preventDefault(); closeModal(); } });
  ['keyup', 'pointerup', 'input'].forEach(k => box.addEventListener(k, () => setTimeout(zeigen, 0)));
  document.getElementById('modal-body').replaceChildren(bar, box, tip);
  try { document.execCommand('defaultParagraphSeparator', false, 'div'); } catch (e) {}
  box.focus(); const s = window.getSelection(); s.selectAllChildren(box); s.collapseToEnd(); zeigen();
}
// Ergebnis in die Notiz übernehmen
function ntNoteSet(o, v) { o.text = v.text; o.rich = v.rich; if (v.al) o.al = v.al; else delete o.al; delete o.size; return o; }
function gregEditComment(e) {
  ntNoteEditor(e, e.pgUnsure ? NT_NOTE_PRUEF : NT_NOTE_GREG, v => {
    const i = gregEntries.indexOf(e); if (i < 0) return;
    gregPush(); if (v) ntNoteSet(e, v); else gregEntries.splice(i, 1);
    gregRefreshList();
  });
}
