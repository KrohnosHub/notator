// ── Klassisch 8: Wiedergabe und PDF ─────────────────────────────────
// Gespielt wird das angezeigte Notenbild (Klang wie bei Choral/Orgel); Stimmen lassen sich einzeln stummschalten.
kl.mute = {}; kl.playSec = -1;
function klPlayTunes(from) {
  const off = kl.sc.voices.map((_, i) => i).filter(i => kl.mute[i]);
  let l = kl.tunes.map((t, i) => ({ obj: t, highlight: true, takt: true, qpm: kl.sc.tempo, voicesOff: off, scroll: 'kl-score-wrap', what: '♩ = ' + kl.sc.tempo + (off.length ? ', ohne ' + off.map(klVName).join(', ') : ''), part: i }));
  if (from && from.part != null) { const i = kl.geo.findIndex(g => g.pi === from.part); l = l.slice(Math.max(0, i)); if (l[0]) l[0].startChar = from.el.startChar; }
  return klHasNotes(kl.sc) ? l : [];
}
function klPlaySettings(btn) {
  const old = document.getElementById('nt-play-pop'); if (old) { old.remove(); return; }
  const d = document.createElement('div'); d.id = 'nt-play-pop'; d.className = 'kl-menu kl-play'; const pr = ntPlayPrefs();
  const row = (...n) => { const r = document.createElement('label'); r.append(...n); d.appendChild(r); return r; };
  const t = klInput(kl.sc.tempo, 'range'); t.min = 30; t.max = 200; t.step = 2; const tv = document.createElement('span'); tv.textContent = '♩ = ' + kl.sc.tempo; t.oninput = () => { kl.sc.tempo = +t.value; tv.textContent = '♩ = ' + t.value; klScheduleAutosave(); }; row(document.createTextNode('Tempo'), t, tv);
  const s = klSelectEl(NT_INSTRUMENTS.map(x => [x.p, x.n]), pr.instr); s.onchange = () => { pr.instr = +s.value; ntPlaySavePrefs(pr); }; row(document.createTextNode('Klang'), s);
  if (kl.sc.voices.length > 1) {
    const g = document.createElement('div'); g.className = 'kl-mute'; const cap = document.createElement('span'); cap.textContent = 'Stimmen'; g.appendChild(cap); d.appendChild(g); const bs = [];
    const draw = () => bs.forEach((b, i) => { b.classList.toggle('on2', !kl.mute[i]); b.title = klVName(i) + (kl.mute[i] ? ' ist stumm' : ' klingt') + ' – antippen zum Umschalten'; });
    kl.sc.voices.forEach((v, i) => { const b = klBtn(v.k, '', () => { kl.mute[i] = !kl.mute[i]; draw(); }, 'kl-ic'); bs.push(b); g.appendChild(b); });
    const all = klBtn('alle', 'Alle Stimmen spielen', () => { kl.mute = {}; draw(); }), solo = klBtn('nur ' + kl.sc.voices[kl.v].k, 'Nur die gewählte Stimme spielen', () => { kl.sc.voices.forEach((_, i) => { kl.mute[i] = i !== kl.v; }); draw(); }); g.append(all, solo); draw();
  }
  const n = document.createElement('div'); n.className = 'kl-info'; n.textContent = 'Änderungen gelten ab dem nächsten Start.'; d.appendChild(n);
  document.body.appendChild(d); const r = btn.getBoundingClientRect(); d.style.top = Math.min(r.bottom + 4, window.innerHeight - d.offsetHeight - 6) + 'px'; d.style.left = Math.max(6, Math.min(r.left - 120, window.innerWidth - d.offsetWidth - 6)) + 'px';
  const close = e => { if (!d.contains(e.target) && !btn.contains(e.target)) { d.remove(); document.removeEventListener('pointerdown', close, true); } }; setTimeout(() => document.addEventListener('pointerdown', close, true), 0);
}
// Anfangstöne aller Stimmen zum Anstimmen
function klStartTone() {
  const p = klPart(), ts = []; p.ms.some(m => { m.v.forEach((v, i) => { if (kl.mute[i]) return; const e = v.find(x => x.p); if (e && !ts.some(t => t.v === i)) ts.push({ v: i, p: e.p }); }); return ts.length > 0; });
  if (!ts.length) { klGst('Keine Noten vorhanden.'); return null; }
  return '[' + [].concat(...ts.map(t => t.p)).map(x => klAbcPitch(x.s, x.a, true)).join('') + ']';
}

// PDF: unabhängig von Anzeige und Bearbeitung in Druckbreite setzen
function klPdfPairs(sc) {
  const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-30000px;top:0;background:#fff;color:#000'; document.body.appendChild(host);
  try {
    const r = klDraw(host, sc, { width: sc.size, edit: false });
    return r.geo.map(g => {
      const svg = g.svg, vb = svg.viewBox && svg.viewBox.baseVal, y0 = (vb && vb.y) || 0, zones = {};
      svg.querySelectorAll('[class*="abcjs-l"]').forEach(n => { const m = /abcjs-l(\d+)/.exec(n.getAttribute('class') || ''); if (!m) return; try { const b = n.getBBox(); if (!b.width && !b.height) return; const z = zones[m[1]] || (zones[m[1]] = { top: Infinity, bottom: -Infinity }); z.top = Math.min(z.top, b.y - y0); z.bottom = Math.max(z.bottom, b.y + b.height - y0); } catch (e) {} });
      const c = svg.cloneNode(true), w = parseFloat(svg.getAttribute('width')), h = parseFloat(svg.getAttribute('height')), bg = document.createElementNS(CL_SVGNS, 'rect');
      Object.entries({ x: (vb && vb.x) || 0, y: y0, width: w, height: h, fill: '#ffffff', stroke: 'none' }).forEach(([k, v]) => bg.setAttribute(k, v)); c.insertBefore(bg, c.firstChild);
      c.setAttribute('width', w); c.setAttribute('height', h); c.setAttribute('color', '#000000'); c.setAttribute('style', 'color:#000;background:#fff'); c.setAttribute('xmlns', CL_SVGNS);
      return { svg: new XMLSerializer().serializeToString(c), lineBoxes: Object.values(zones).filter(z => isFinite(z.top)), pageBreakBefore: g.pi > 0 && !!sc.parts[g.pi].pb, breakLines: [] };
    });
  } finally { host.remove(); }
}
function klExportPDF() {
  if (!(window.jspdf || {}).jsPDF) { klGst('jsPDF lädt…'); loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', klExportPDF); return; }
  if (!klHasNotes(kl.sc)) { window._ntPdfBusy = 0; klGst('PDF: keine Noten vorhanden'); return; }
  clEnsureAbcjs(() => { klGst('PDF wird erstellt…'); gregAssemblePdf(klPdfPairs(kl.sc), klFileBase() + '.pdf'); });
}
