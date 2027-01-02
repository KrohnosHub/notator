// ── 4. Rendern mit abcjs (inkl. verkleinerter Liqueszenz-Noten) ──
// Jedes Stück (X:-Block, = Abschnitt) bekommt ein eigenes SVG -- abcjs
// rendert in ein einzelnes Element sonst nur das erste Stück.
function clRenderAbc(el, abc, liqChars, staffwidth, onNoteClick, pbRanges) {
  if (!window.ABCJS) { el.textContent = 'Notensatz-Bibliothek (abcjs) nicht geladen – Internetverbindung prüfen.'; return []; }
  el.innerHTML = '';
  const starts = [];
  const re = /^X:/gm; let m;
  while ((m = re.exec(abc))) starts.push(m.index);
  if (!starts.length) starts.push(0);
  const all = [];
  starts.forEach((st, ti) => {
    const en = ti + 1 < starts.length ? starts[ti + 1] : abc.length;
    let part = abc.slice(st, en);
    const div = document.createElement('div');
    div.className = 'cl-tune';
    div.setAttribute('data-tune', ti);
    div.style.position = 'relative';
    el.appendChild(div);
    const abcOpts = {
      add_classes: true,
      clickListener: onNoteClick ? function(abcelem, tuneNumber, classes, analysis, drag, ev) { onNoteClick(st + (abcelem.startChar || 0), ev, st + (abcelem.endChar || abcelem.startChar || 0)); } : undefined,
      staffwidth: staffwidth || 740,
      paddingleft: 10, paddingright: 10, paddingbottom: 6, // unten wenig Rand: Abstand zum nächsten Abschnitt wie im Choral
      format: { titlefont: '"Palatino Linotype", Palatino, serif 18', subtitlefont: '"Palatino Linotype", Palatino, serif 13', composerfont: '"Palatino Linotype", Palatino, serif 11 italic', infofont: '"Palatino Linotype", Palatino, serif 11 italic', vocalfont: '"Palatino Linotype", Palatino, serif 13', annotationfont: '"Palatino Linotype", Palatino, serif 13' },
    };
    let tunes = ABCJS.renderAbc(div, part, abcOpts);
    // Feste Zeilenumbrüche (Build 479, Meldung Matthias): abcjs streckt jede Zeile ausser der letzten auf die volle Breite. Der Platzhalter
    // «y####» am Zeilenende ist nur geschätzt und wird von abcjs mitgestreckt – deshalb messen und höchstens viermal nachstellen.
    const padHist = {};
    for (let it = 0; it < 4; it++) {
      const fixed = clFixFreeText(clFixForcedPads(part, tunes, abcOpts, padHist), part, tunes, div);
      if (!fixed) break;
      part = fixed; el.removeChild(div); div.innerHTML = ''; el.appendChild(div);
      tunes = ABCJS.renderAbc(div, part, abcOpts);
    }
    // Zeilen (abcjs-l<N>), in denen ein manueller Seitenumbruch beginnt (für Vorschau und PDF)
    div._pbLineNums = [];
    (pbRanges || []).forEach(r => {
      if (r.start < st || r.start >= en) return;
      const rs = r.start - st, re = r.end - st; let ln = null;
      tunes.forEach(t => (t.lines || []).forEach(line => (line.staff || []).forEach(sf => (sf.voices || []).forEach(v => v.forEach(elem => {
        if (ln != null || elem.el_type !== 'note' || elem.rest || !(elem.startChar < re && elem.endChar > rs)) return;
        (elem.abselem && elem.abselem.elemset || []).forEach(g => {
          if (ln != null || !g || !g.getAttribute) return;
          const m = String(g.getAttribute('class') || '').match(/abcjs-l(\d+)/); if (m) ln = +m[1];
        });
      })))));
      if (ln != null && div._pbLineNums.indexOf(ln) < 0) div._pbLineNums.push(ln);
    });
    const liq = new Set((liqChars || []).filter(c => c >= st && c < en).map(c => c - st));
    if (liq.size) {
      tunes.forEach(t => (t.lines || []).forEach(line => (line.staff || []).forEach(sf => (sf.voices || []).forEach(v => v.forEach(elem => {
        if (elem.el_type !== 'note' || elem.rest) return;
        let hit = false;
        liq.forEach(c => { if (c >= elem.startChar && c < elem.endChar) hit = true; });
        if (!hit || !elem.abselem || !elem.abselem.elemset) return;
        elem.abselem.elemset.forEach(g => {
          try {
            // um die Mitte des Notenkopfs verkleinern, nicht um die Mitte der
            // ganzen Gruppe (Hals/Balken) – sonst rutscht der Kopf auf eine
            // falsche Tonhöhe
            const heads = (g.classList && g.classList.contains('abcjs-notehead')) ? [g] : Array.from(g.querySelectorAll ? g.querySelectorAll('.abcjs-notehead') : []);
            if (!heads.length) return; // Hals, Fähnchen, Balken unverändert lassen
            // Nur den Notenkopf verkleinern, verankert an der Halsseite:
            // Tonhöhe bleibt, Hals und Balken bleiben angeschlossen.
            const stem = (g.querySelector && g.querySelector('.abcjs-stem')) ||
              elem.abselem.elemset.find(x => x.classList && x.classList.contains('abcjs-stem'));
            const sb = stem ? stem.getBBox() : null;
            heads.forEach(h => {
              const bb = h.getBBox();
              const cy = bb.y + bb.height / 2;
              const cx = sb ? ((sb.x + sb.width / 2) > (bb.x + bb.width / 2) ? bb.x + bb.width : bb.x) : bb.x + bb.width / 2;
              h.setAttribute('transform', 'translate(' + cx + ',' + cy + ') scale(0.7) translate(' + (-cx) + ',' + (-cy) + ')');
            });
          } catch (e) {}
        });
      })))));
    }
    const grand = /%%score/.test(part);
    div.querySelectorAll('svg').forEach(sv => { clPlaceLyricAnnotations(sv, grand); clSystemEndLines(sv); clTightenHeader(sv); });
    // abcjs fixiert die Höhe des Containers auf die ursprüngliche SVG-Höhe;
    // nach clTightenHeader ist das SVG niedriger -> sonst Leerraum zwischen
    // den Abschnitten (Höhe folgt jetzt dem SVG).
    div.style.height = 'auto';
    tunes.forEach(t => { t._ntOff = st; });
    all.push(...tunes);
  });
  return all;
}

// abcjs lässt zwischen Kopfbereich (Titel/Untertitel/Kopfzeile) und dem
// ersten Notensystem sehr viel Luft (~80 px). Der Kopfblock wird darum nach
// unten an die Musik herangerückt (Abstand CL_HEADER_GAP) und der frei
// gewordene Streifen oben per viewBox abgeschnitten. Die Musik selbst behält
// ihre Koordinaten (wichtig für Freitext-Positionen und PDF-Seitenumbruch).
const CL_HEADER_GAP = 24; // px, ergibt im PDF ca. 0,6–0,9 cm je nach Breite
function clTightenHeader(svg) {
  const meta = svg.querySelector('g.abcjs-meta-top');
  if (!meta) return;
  let hb;
  try { const b = meta.getBBox(); if (!b.height) return; hb = b.y + b.height; } catch (e) { return; }
  let top = Infinity;
  Array.from(svg.children).forEach(c => {
    if (c === meta || /^(style|title|defs)$/i.test(c.tagName)) return;
    try { const b = c.getBBox(); if (b.height || b.width) top = Math.min(top, b.y); } catch (e) {}
  });
  if (!isFinite(top)) return;
  const delta = Math.floor(top - hb - CL_HEADER_GAP);
  if (delta <= 2) return;
  const w = parseFloat(svg.getAttribute('width')) || svg.getBoundingClientRect().width;
  const h = parseFloat(svg.getAttribute('height')) || svg.getBoundingClientRect().height;
  meta.setAttribute('transform', 'translate(0,' + delta + ')');
  svg.setAttribute('viewBox', '0 ' + delta + ' ' + w + ' ' + (h - delta));
  svg.setAttribute('width', w);
  svg.setAttribute('height', h - delta);
}

// Verschiebt Unter-Beschriftungen (iij., ij., Ant. …) auf die Grundlinie
// der Textzeile desselben Systems und gibt ihnen dieselbe Schrift wie der
// gesungene Text -- so stehen sie wie im Choralsatz direkt im Text.
// Systemende ohne Trennstrich: gestrichelter Strich über alle Systeme der
// Zeile (übliche Satzpraxis, wenn eine Phrase über den Zeilenumbruch läuft –
// gestrichelter oder gar kein Strich; gestrichelt bleibt er von den
// durchgezogenen Strichen der Divisiones unterscheidbar). abcjs kennt keinen
// gestrichelten Taktstrich, darum nachträglich ins SVG gezeichnet.
function clSystemEndLines(svg) {
  const ns = 'http://www.w3.org/2000/svg';
  const lineOf = el => { const m = String(el.getAttribute('class') || '').match(/abcjs-l(\d+)/); return m ? m[1] : null; };
  const bbox = el => { try { return el.getBBox(); } catch (e) { return null; } };
  const staves = {};
  svg.querySelectorAll('.abcjs-staff').forEach(st => {
    const l = lineOf(st); const b = bbox(st); if (l === null || !b || !b.width) return;
    const o = staves[l] || (staves[l] = { x2: 0, y1: Infinity, y2: -Infinity });
    o.x2 = Math.max(o.x2, b.x + b.width); o.y1 = Math.min(o.y1, b.y); o.y2 = Math.max(o.y2, b.y + b.height);
  });
  Object.keys(staves).forEach(l => {
    const o = staves[l];
    let endsWithBar = false;
    svg.querySelectorAll('.abcjs-bar.abcjs-l' + l).forEach(bEl => { const b = bbox(bEl); if (b && b.x + b.width >= o.x2 - 3) endsWithBar = true; });
    if (endsWithBar) return;
    const ln = document.createElementNS(ns, 'line');
    ln.setAttribute('x1', o.x2 - 0.5); ln.setAttribute('x2', o.x2 - 0.5);
    ln.setAttribute('y1', o.y1); ln.setAttribute('y2', o.y2);
    ln.setAttribute('stroke', '#000'); ln.setAttribute('stroke-width', '0.8');
    ln.setAttribute('stroke-dasharray', '3,2');
    ln.setAttribute('class', 'cl-sysend');
    svg.appendChild(ln);
  });
}

function clPlaceLyricAnnotations(svg, grand) {
  const lineOf = el => { const m = String(el.getAttribute('class') || '').match(/abcjs-l(\d+)/); return m ? m[1] : null; };
  const lyricsByLine = {}, barsByLine = {};
  svg.querySelectorAll('text.abcjs-lyric').forEach(t => {
    const l = lineOf(t); if (l === null || !t.textContent.trim()) return;
    (lyricsByLine[l] = lyricsByLine[l] || []).push(t);
  });
  svg.querySelectorAll('.abcjs-bar').forEach(bEl => {
    const l = lineOf(bEl); if (l === null) return;
    (barsByLine[l] = barsByLine[l] || []).push(bEl);
  });
  const bbox = el => { try { return el.getBBox(); } catch (e) { return null; } };
  const setX = (a, x, anchor) => {
    a.setAttribute('x', x); a.setAttribute('text-anchor', anchor);
    a.querySelectorAll('tspan').forEach(sp => { if (sp.hasAttribute('x')) sp.setAttribute('x', x); });
  };
  svg.querySelectorAll('text.abcjs-annotation').forEach(a => {
    if ((a.textContent || '').indexOf(CL_MARK_REG) >= 0) return;   // steht über der Note: clHintPlace()
    if ((a.textContent || '').indexOf(CL_MARK_FREE) >= 0) (a.querySelector('tspan') ? a.querySelectorAll('tspan') : [a]).forEach(s => { s.textContent = s.textContent.split(CL_MARK_FREE).join(''); });
    const l = lineOf(a);
    const lys = l !== null ? lyricsByLine[l] : null;
    if (!lys || !lys.length) return;
    const ly = lys[0];
    const y = ly.getAttribute('y');
    a.setAttribute('y', y);
    a.querySelectorAll('tspan').forEach(sp => { if (sp.hasAttribute('y')) sp.setAttribute('y', y); });
    ['font-family', 'font-size', 'font-weight'].forEach(k => { if (ly.getAttribute(k)) a.setAttribute(k, ly.getAttribute(k)); });
    a.setAttribute('font-style', 'normal');
    a.setAttribute('dominant-baseline', ly.getAttribute('dominant-baseline') || 'auto');
    const txt = a.textContent || '';
    const ab = bbox(a); if (!ab) return;
    if (txt.indexOf(CL_MARK_VTR) >= 0) {
      // unter der Silbe, zu der die Anmerkung gehört: linker Rand der ersten Textzeile, Zeilen wie bei abcjs (dy 1.2em)
      let best = null, bd = Infinity;
      lys.forEach(t => { const s0 = t.querySelector('tspan') || t, sb = bbox(s0), d = sb && sb.width ? Math.abs(sb.x + sb.width / 2 - ab.x) : Infinity; if (d < bd) { bd = d; best = { x: parseFloat(s0.getAttribute('x')) || sb.x + sb.width / 2, w: s0.getComputedTextLength ? s0.getComputedTextLength() : sb.width }; } });
      const x = (best ? best.x - best.w / 2 : ab.x).toFixed(2), rows = [''].concat(txt.split(CL_MARK_VTR)[1].split(CL_MARK_VTX));
      a.textContent = ''; setX(a, x, 'start');
      rows.forEach((r, i) => { const sp = document.createElementNS('http://www.w3.org/2000/svg', 'tspan'); sp.setAttribute('x', x); if (i) sp.setAttribute('dy', '1.2em'); sp.textContent = r || '\u00a0'; a.appendChild(sp); });
    } else if (txt.indexOf(CL_MARK_VTX) >= 0) {
      // Zeile je Strophe wie die Silben von abcjs (dy 1.2em); Strophe 1 bleibt leer, dort folgt der ganze Kehrvers
      let right = -Infinity; lys.forEach(t => { const tb = bbox(t); if (tb && tb.x < ab.x) right = Math.max(right, tb.x + tb.width); });
      (barsByLine[l] || []).forEach(bEl => { const bb = bbox(bEl); if (bb && bb.x < ab.x) right = Math.max(right, bb.x + bb.width); });   // steht hinter dem Doppelstrich (Build 509)
      const x = (isFinite(right) ? right + 10 : ab.x).toFixed(2), rows = [''].concat(txt.split(CL_MARK_VTX).slice(1));
      a.textContent = ''; setX(a, x, 'start');
      rows.forEach((r, i) => { const sp = document.createElementNS('http://www.w3.org/2000/svg', 'tspan'); sp.setAttribute('x', x); if (i) sp.setAttribute('dy', '1.2em'); sp.textContent = r || '\u00a0'; a.appendChild(sp); });
    } else if (txt.indexOf(CL_MARK_SYL) >= 0) {
      // direkt vor die nächste Silbe rechts davon
      let best = null;
      lys.forEach(t => { const tb = bbox(t); if (tb && tb.x >= ab.x - 2 && (!best || tb.x < best.x)) best = tb; });
      if (best) setX(a, best.x - 5, 'end');
    } else if (txt.indexOf(CL_MARK_BAR) >= 0) {
      // mittig unter den nächsten Trennstrich rechts davon
      let best = null;
      (barsByLine[l] || []).forEach(bEl => { const bb = bbox(bEl); if (bb && bb.x >= ab.x - 2 && (!best || bb.x < best.x)) best = bb; });
      // Im Orgelsatz läuft der Taktstrich durch die Textzeile -> Text
      // rechtsbündig direkt vor den Strich statt mittig darunter.
      if (best) { if (grand) setX(a, best.x - 4, 'end'); else setX(a, best.x + best.width / 2, 'middle'); }
    }
  });
}


// Strophennummern («2. Mens», «3. E») linksbündig untereinander wie im Choral – abcjs zentriert jede Zeile
// einzeln unter der Note, die Nummern standen dadurch versetzt (Build 463)
function clAlignVerseNums(el) {
  const NUM = /^\s*\d+\.[\s\u00a0]/;
  el.querySelectorAll('text.abcjs-lyric').forEach(t => {
    const sp = Array.from(t.querySelectorAll('tspan'));
    const num = sp.filter(s => NUM.test(s.textContent || ''));
    if (!num.length) return;
    let left = Infinity;
    num.forEach(s => { const x = parseFloat(s.getAttribute('x')), w = s.getComputedTextLength(); if (isFinite(x) && w) left = Math.min(left, x - w / 2); });
    if (!isFinite(left)) return;
    num.forEach(s => { const w = s.getComputedTextLength(); s.setAttribute('x', (left + w / 2).toFixed(2)); });
  });
}

// Natürlicher Notenabstand von abcjs (px je Ganze), einmal gemessen an einer kurzen, ungestreckten Zeile
let _clNatSpacing = null;
function clNaturalSpacing(opts) {
  if (_clNatSpacing) return _clNatSpacing;
  const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden';
  document.body.appendChild(d);
  try {
    const t = ABCJS.renderAbc(d, 'X:1\nL:1/8\nK:C\nC D E F G|]\n', opts)[0];
    _clNatSpacing = clLineSpacing(t.lines[0]);
  } catch (e) {}
  d.remove();
  return _clNatSpacing;
}
// Abstand je Ganze in einer Zeile: Median von dx/Dauer aufeinanderfolgender Noten der Oberstimme
// (breite Silben machen einzelne Abstände grösser, Vorzeichen kleiner – der Median trifft den Grundabstand)
function clLineSpacing(line) {
  const v = line && line.staffGroup && line.staffGroup.voices && line.staffGroup.voices[0]; if (!v) return null;
  const rs = []; let prev = null;
  v.children.forEach(c => {
    if (c.type === 'note' && c.duration > 0) {
      if (prev) { const r = (c.x - prev.x) / prev.duration; if (r > 0) rs.push(r); }
      prev = c;
    } else if (c.type === 'bar') prev = null;
  });
  if (!rs.length) return null;
  rs.sort((a, b) => a - b);
  return rs[rs.length >> 1];
}
// Liefert den Abschnitt mit korrigierten Platzhaltern oder null, wenn alles passt. hist: je Zeilennummer die letzte Messung {y, a}
// Text ohne Noten («3x wiederholen»): abcjs staucht in vollen Zeilen auch den Platzhalter, der Text ragte über das Zeilenende hinaus oder in die
// nächste Silbe (Build 533). Messen und den Platzhalter (in allen Stimmen der Zeile) vergrössern. fixed = schon geänderter Satz oder null
function clFixFreeText(fixed, part, tunes, div) {
  const texte = Array.from(div.querySelectorAll('text.abcjs-annotation')).filter(a => (a.textContent || '').indexOf(CL_MARK_FREE) >= 0);
  if (!texte.length) return fixed;
  let out = fixed || part, neu = false, pos = -1;
  texte.forEach(a => {
    pos = part.indexOf(CL_MARK_FREE, pos + 1); if (pos < 0) return;
    const y = /"y(\d{4})/.exec(part.slice(pos)); if (!y) return;
    const at = pos + y.index + 1; let kind = null, next = null, ende = 0;
    (tunes || []).forEach(t => (t.lines || []).forEach(l => l.staffGroup && l.staffGroup.voices.forEach(v => v.children.forEach((c, i) => {
      const e = c.abcelem; if (kind || !e || e.startChar == null || !(e.startChar <= at && e.endChar >= at)) return;
      kind = c; next = v.children[i + 1]; ende = l.staffGroup.w;
      if (next && next.abcelem && /^\s*y\d{4}\s*$/.test(part.slice(next.abcelem.startChar, next.abcelem.endChar))) next = null;   // Platzhalter am Zeilenende: dort ist ohnehin leer
    }))));
    let b; try { b = a.getBBox(); } catch (e) { return; }
    if (!kind || !b || !b.width) return;
    const grenze = next ? next.x : ende, fehlt = b.x + b.width + 6 - grenze, hat = Math.max(8, grenze - kind.x);
    if (fehlt <= 0) return;
    const wert = 'y' + String(Math.min(9999, Math.ceil(+y[1] * (hat + fehlt) / hat * 1.1) + 1)).padStart(4, '0');
    // gleiche Stelle in den Unterstimmen: der k-te vierstellige Platzhalter ihrer Zeile
    const za = part.lastIndexOf('\n', at) + 1, k = (part.slice(za, at).match(/y\d{4}/g) || []).length; let z = za;
    while (z < part.length) {
      let ze = part.indexOf('\n', z); if (ze < 0) ze = part.length; const s = part.slice(z, ze);
      if (z > za && (/^\[V:S\]/.test(s) || !/^(\[V:|w:)/.test(s))) break;
      if (!/^w:/.test(s)) { const m = [...s.matchAll(/y\d{4}/g)][k]; if (m) { out = out.slice(0, z + m.index) + wert + out.slice(z + m.index + 5); neu = true; } }
      z = ze + 1;
    }
  });
  return neu ? out : fixed;
}
function clFixForcedPads(part, tunes, opts, hist) {
  const nat = clNaturalSpacing(opts); if (!nat) return null;
  let out = part, changed = false;
  (tunes || []).forEach(t => (t.lines || []).forEach((line, li) => {
    if (!line.staffGroup || li === t.lines.length - 1) return;
    const pads = [];
    line.staffGroup.voices.forEach(v => {
      const c = v.children[v.children.length - 1], ae = c && c.abcelem;
      if (!ae || c.type !== 'rest' || ae.startChar == null) return;
      const m = /y\d{4}/.exec(part.slice(ae.startChar, ae.endChar + 1));
      if (m) pads.push(ae.startChar + m.index);
    });
    if (!pads.length) return;
    const y0 = +part.slice(pads[0] + 1, pads[0] + 5);
    const a = clLineSpacing(line); if (!a) return;
    const ratio = a / nat;
    const prev = hist[li]; hist[li] = { y: y0, a };
    if (window._clPadLog) window._clPadLog.push({ li, y0, a: Math.round(a), nat: Math.round(nat) });
    if (ratio > 0.97 && ratio < 1.03) return;
    // Gemessen: Abstand ≈ K / (Platzhalter + c) – der Kehrwert verläuft linear. Erste Schätzung mit c ≈ 0.6 × Satzbreite, danach Sekante auf 1/Abstand.
    let y1;
    if (prev && prev.y !== y0 && Math.abs(1 / prev.a - 1 / a) > 1e-7) y1 = y0 + (1 / nat - 1 / a) * (y0 - prev.y) / (1 / a - 1 / prev.a);
    else { const c = 0.6 * ((opts && opts.staffwidth) || 740); y1 = (y0 + c) * ratio - c; }
    y1 = Math.min(9999, Math.max(1, Math.round(y1)));
    if (y1 === y0) return;
    pads.forEach(ps => { out = out.slice(0, ps) + 'y' + String(y1).padStart(4, '0') + out.slice(ps + 5); });
    changed = true;
  }));
  return changed ? out : null;
}
