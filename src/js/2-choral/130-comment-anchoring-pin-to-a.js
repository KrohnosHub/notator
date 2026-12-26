// ── Comment ("Freitext") anchoring: pin to a NOTE, not a page % ─────────
// Earlier versions stored a comment's position as a % of the page. That's
// fundamentally fragile: the % only maps back to the same VISUAL spot if
// the chant re-wraps onto exactly the same lines every time it's rendered,
// which isn't guaranteed (different active/inactive rendering paths,
// different window sizes on reopening a saved file, etc.) — years of
// whack-a-mole bugs traced back to this. Comments are now anchored to a
// specific NOTE (by its ordinal position among all note-bearing entries)
// plus a small (dx, dy) fine-offset in the SVG's own native coordinate
// units. Wherever that note ends up — different line, different section
// box, different PDF layout — the comment moves with it, which also
// matches how people actually use these (as a label pointing at a
// specific spot in the music). Legacy %-based comments (comment.x/y,
// no anchorNoteIdx) still render via the old formula as a fallback.

// Counts note-bearing entries up to (not including) index `uptoIdx` in an
// entries array (default: the whole array) — this ordinal count IS the
// anchor id. Divisios/comments/specials don't interrupt the count, they're
// simply skipped, same on both the "store anchor" and "resolve anchor" side.
function gregCountNoteEntries(entries, uptoIdx) {
  const end = (uptoIdx == null) ? entries.length : uptoIdx;
  let n = 0;
  for (let i = 0; i < end && i < entries.length; i++) {
    const e = entries[i];
    if (e.type === 'note' && e.pitches && e.pitches.length) n++;
  }
  return n;
}

// Inverse of gregCountNoteEntries: given the ordinal index of a note-bearing
// entry (0-based, matching gregResolveAnchorPosition/gregFindNearestNoteOrdinal's
// numbering), returns its actual index within `entries`. Used to jump from
// "the note the user clicked on" back to "which row in the entry list is
// that".
// Build 450 (Meldung Matthias: Klick öffnete eine Neume ca. 2 Silben weiter rechts): Ein Eintrag mit vielen Tönen («efgfddfe»)
// zeichnet exsurge als mehrere Neumen – «ein Eintrag = eine Notengruppe» stimmte dann ab dort nicht mehr. Jetzt wird je Eintrag
// gezählt, wie viele Notengruppen sein GABC ergibt (wie die rote Hervorhebung, gregEntryNotationEls).
function gregEntryNotationCount(e) {
  if (!e || e.type !== 'note' || !e.pitches || !e.pitches.length) return 0;
  if (typeof gregEntriesToBody !== 'function' || typeof gregCountNoteBearingNotations !== 'function' || typeof exsurge === 'undefined') return 1;
  const sig = JSON.stringify([e.pitches, e.neume, e.notes ? e.notes.length : 0, e.accidental || '', e.rawPitches || '']);
  if (e._ntCountSig === sig && typeof e._ntCount === 'number') return e._ntCount;
  let n = null;
  try { n = gregCountNoteBearingNotations(gregEntriesToBody([Object.assign({}, e, {syllable: e.syllable || 'x'})], 'c4'), new exsurge.ChantContext()); } catch (err) { n = null; }
  n = n == null || n < 1 ? 1 : n;
  try { Object.defineProperty(e, '_ntCount', {value: n, writable: true, configurable: true, enumerable: false});
    Object.defineProperty(e, '_ntCountSig', {value: sig, writable: true, configurable: true, enumerable: false}); } catch (err) { /* eingefroren */ }
  return n;
}
function gregOrdinalToEntryIndex(entries, ordinal) {
  let n = 0;
  for (let i = 0; i < entries.length; i++) {
    const k = gregEntryNotationCount(entries[i]);
    if (k && ordinal < n + k) return i;
    n += k;
  }
  return null;
}
// Notengruppen-Nummer (wie in score.notations gezählt) des ersten Eintrags ab Index i
function gregEntryToOrdinal(entries, i) {
  let n = 0; for (let k = 0; k < i && k < entries.length; k++) n += gregEntryNotationCount(entries[k]);
  return n;
}

// Resolves an ordinal note index to its absolute {x,y} position in the
// SVG's native (viewBox) coordinate space, using a rendered ChantScore.
function gregResolveAnchorPosition(score, anchorNoteIdx) {
  if (!score || !score.notations || !score.lines || anchorNoteIdx == null) return null;
  let n = 0, foundIdx = -1;
  for (let i = 0; i < score.notations.length; i++) {
    const nt = score.notations[i];
    if (nt.notes && nt.notes.length) {
      if (n === anchorNoteIdx) { foundIdx = i; break; }
      n++;
    }
  }
  if (foundIdx === -1) {
    // anchor index out of range (e.g. notes were deleted since) — clamp to the last note
    for (let i = 0; i < score.notations.length; i++)
      if (score.notations[i].notes && score.notations[i].notes.length) foundIdx = i;
  }
  if (foundIdx === -1) return null;
  const nt = score.notations[foundIdx];
  let line = null;
  for (const l of score.lines) {
    if (foundIdx >= l.notationsStartIndex && foundIdx < l.notationsStartIndex + l.numNotationsOnLine) { line = l; break; }
  }
  if (!line) return null;
  return { x: (line.bounds.x || 0) + nt.bounds.x, y: (line.bounds.y || 0) + nt.bounds.y, lineTop: line.bounds.y || 0 };
}

// Finds the gregEntries[] index of the note-bearing entry whose rendered
// glyph — or lyric text underneath it — contains the given native-
// coordinate point (px, py; already transformed via
// svgEl.getScreenCTM().inverse(), same space as notation.bounds). Unlike a
// single-anchor-point distance check, this tests the notation's actual
// bounding box (nt.bounds spans the FULL neume shape, since exsurge unions
// every glyph piece into it via addVisualizer — see e.g. a 3-note Torculus,
// whose bounds cover all three noteheads, not just the first). A generous
// band is added below the box to also catch the lyric syllable rendered
// underneath, so clicking the text opens the same entry too. Returns null
// if the point falls in genuinely empty staff space.
function gregFindEntryAtNativePoint(score, entries, px, py, ctxt) {
  if (!score || !score.notations || !score.lines) return null;
  const si = (ctxt && ctxt.staffInterval) ? ctxt.staffInterval : 10;
  const pad = si * 0.35;
  const lyricBand = si * 3; // covers the syllable text rendered below the staff
  let ordinal = -1, bestIdx = null, bestArea = Infinity;
  for (let i = 0; i < score.notations.length; i++) {
    const nt = score.notations[i];
    const isNote = !!(nt.notes && nt.notes.length);
    if (isNote) ordinal++;
    if (!isNote) continue;
    let line = null;
    for (const l of score.lines) {
      if (i >= l.notationsStartIndex && i < l.notationsStartIndex + l.numNotationsOnLine) { line = l; break; }
    }
    if (!line) continue;
    const bx = (line.bounds.x || 0) + nt.bounds.x;
    const by = (line.bounds.y || 0) + nt.bounds.y;
    const bw = nt.bounds.width || 0;
    const bh = nt.bounds.height || 0;
    const rx = bx - pad, ry = by - pad, rw = bw + pad * 2, rh = bh + pad * 2 + lyricBand;
    if (px >= rx && px <= rx + rw && py >= ry && py <= ry + rh) {
      const area = rw * rh;
      if (area < bestArea) { bestArea = area; bestIdx = ordinal; } // smallest matching glyph wins on overlap
    }
  }
  if (bestIdx == null) return null;
  return gregOrdinalToEntryIndex(entries, bestIdx);
}

// Finds the ordinal index of the note-bearing notation nearest to a given
// native-coordinate point — used to (re-)anchor a comment after it's
// dragged to a new spot.
function gregFindNearestNoteOrdinal(score, nativeX, nativeY) {
  if (!score || !score.notations || !score.lines) return null;
  let bestOrdinal = null, bestDist = Infinity, n = 0;
  for (let i = 0; i < score.notations.length; i++) {
    const nt = score.notations[i];
    if (!(nt.notes && nt.notes.length)) continue;
    let line = null;
    for (const l of score.lines) {
      if (i >= l.notationsStartIndex && i < l.notationsStartIndex + l.numNotationsOnLine) { line = l; break; }
    }
    if (line) {
      const ax = (line.bounds.x || 0) + nt.bounds.x;
      const ay = (line.bounds.y || 0) + nt.bounds.y;
      const d = Math.hypot(ax - nativeX, ay - nativeY);
      if (d < bestDist) { bestDist = d; bestOrdinal = n; }
    }
    n++;
  }
  return bestOrdinal;
}

// Computes the CSS pixel {left, top} (relative to svgEl's offsetParent) for
// a comment div, plus the current native->CSS scale factors (needed when
// converting a drag delta back into native units for re-saving). Falls
// back to the legacy %-of-page formula for older comments that don't have
// an anchorNoteIdx yet.
// Embeds comment ("Freitext") entries directly INSIDE the given <svg> as
// native SVG <text> elements, positioned in the SAME coordinate system as
// the notes themselves (native viewBox units, via gregResolveAnchorPosition
// — identical to how the PDF export already embeds them). This replaces an
// earlier HTML-div-overlay approach that computed CSS pixel positions via
// svgEl.offsetWidth/Height/Left/Top: those DOM measurements kept turning
// out to differ subtly between the active section's DOM structure
// (#greg-svg-wrap wrapping the <svg>) and a static preview's structure (the
// <svg> is a direct child of the section box) — and no amount of chasing
// individual discrepancies (container size, padding offsets, render
// timing, page width...) fully eliminated the resulting position drift
// across many rounds. Embedding directly in the SVG's own coordinate
// system sidesteps the whole class of bug: the exact same <text> element,
// at the exact same native (x,y), looks IDENTICAL wherever that SVG is
// displayed, because there's no separate overlay-positioning step left to
// disagree with it.
function gregEmbedCommentsIntoSvg(svgEl, entries, score, interactive) {
  if (!svgEl) return;
  svgEl.querySelectorAll('.greg-comment-text, .greg-comment-hit').forEach(t => t.remove());
  const svgNS = 'http://www.w3.org/2000/svg';
  (entries || []).forEach(function(e) {
    if (e.type !== 'comment') return;
    const anchor = (e.anchorNoteIdx != null) ? gregResolveAnchorPosition(score, e.anchorNoteIdx) : null;
    let x, y;
    if (anchor) {
      x = anchor.x + (e.dx || 0);
      y = anchor.y + (e.dy || 0);
      // «⚠ prüfen» (Build 439): oberhalb des eigenen Systems statt fest 110 Einheiten über der Note – das lag im Text des
      // vorigen Systems, bei Strophen mitten in deren Zeilen (Meldung Matthias, Salve mater)
      if (e.pgUnsure) y = anchor.lineTop - 32 + (e.dy === -110 ? 0 : (e.dy || 0));
    } else {
      // Legacy fallback for comments saved before note-anchoring existed
      const vb = (svgEl.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number);
      const vbOk = vb.length === 4 && vb.every(n => !isNaN(n));
      const vbMinX = vbOk ? vb[0] : 0, vbMinY = vbOk ? vb[1] : 0;
      const vbW = (vbOk && vb[2]) || parseFloat(svgEl.getAttribute('width')) || 700;
      const vbH = (vbOk && vb[3]) || parseFloat(svgEl.getAttribute('height')) || 300;
      x = vbMinX + (e.x || 10) / 100 * vbW;
      y = vbMinY + (e.y || 10) / 100 * vbH;
    }
    const t = document.createElementNS(svgNS, 'text');
    t.setAttribute('class', 'greg-comment-text');
    // Clamp inside the visible viewBox — mainly a safety net for legacy
    // (pre-anchoring) comments whose % position could be garbage data from
    // an old buggy version; a properly anchored position should already
    // be within the score's own bounds.
    const vbc = (svgEl.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number);
    const vbcOk = vbc.length === 4 && vbc.every(n => !isNaN(n));
    const cMinX = vbcOk ? vbc[0] : 0, cMinY = vbcOk ? vbc[1] : 0;
    const cW = (vbcOk && vbc[2]) || parseFloat(svgEl.getAttribute('width')) || 700;
    const cH = (vbcOk && vbc[3]) || parseFloat(svgEl.getAttribute('height')) || 300;
    x = Math.min(Math.max(x, cMinX + 4), cMinX + cW - 4);
    y = Math.min(Math.max(y, cMinY + 4), cMinY + cH - 4);
    t.setAttribute('x', x.toFixed(2));
    t.setAttribute('y', y.toFixed(2));
    // «⚠ prüfen» aus «PDF lesen» (Build 435): rot und fett – blassbraun wurde es auf dem Handy übersehen (Meldung Matthias)
    ntNoteFill(t, e, e.pgUnsure ? NT_NOTE_PRUEF : NT_NOTE_GREG);

    if (interactive) gregCommentGrip(svgEl, score, e, t);
    else {
      t.style.pointerEvents = 'none';
    }

    svgEl.appendChild(t);
    if (t._grip) { t._grip.place(); svgEl.appendChild(t._grip.el); }
  });
}

// Griff einer Notiz (Build 510, Meldung Matthias): unsichtbare Fläche mit Rand um den Text. Vorher zählte nur der Text selbst – knapp daneben (oder auf dem
// Tablet immer) setzte der Klick eine Neume. Maus, Finger und Stift: ziehen verschiebt, Doppelklick/-tipp ändert den Text; nie eine Note.
function gregCommentGrip(svgEl, score, e, t) {
  t.style.pointerEvents = 'none';
  const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'), grob = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches), PX = grob ? 14 : 9, PY = grob ? 12 : 7;
  r.setAttribute('class', 'greg-comment-hit'); r.setAttribute('fill', '#2a6ac0'); r.setAttribute('fill-opacity', '0'); r.setAttribute('rx', '4');
  const place = () => {
    let bb = null; try { bb = t.getBBox(); } catch (x) {}
    const tx = parseFloat(t.getAttribute('x')), ty = parseFloat(t.getAttribute('y'));
    if (!bb || !bb.width) bb = { x: tx, y: ty - 12, width: 7 * String(e.text || '').length, height: 16 };
    r.setAttribute('x', bb.x - PX); r.setAttribute('y', bb.y - PY); r.setAttribute('width', bb.width + 2 * PX); r.setAttribute('height', bb.height + 2 * PY);
  };
  const stop = ev => { if (ev.touches && ev.touches.length > 1) return; ev.stopPropagation(); if (ev.touches && ev.cancelable) ev.preventDefault(); }, hover = on => r.setAttribute('fill-opacity', on ? '0.12' : '0');
  ['click', 'dblclick', 'mousedown', 'mousemove', 'touchstart', 'touchmove', 'touchend'].forEach(k => r.addEventListener(k, stop, { passive: false }));
  r.addEventListener('pointerenter', () => { gregGhostRemove(svgEl); hover(true); });
  let zug = null, tipp = 0;
  r.addEventListener('pointerleave', () => { if (!zug) hover(false); });
  const pos = ev => { const p = svgEl.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svgEl.getScreenCTM().inverse()); };
  r.addEventListener('pointerdown', ev => {
    if (ev.button || !ev.isPrimary || !svgEl.getScreenCTM()) return;
    ev.preventDefault(); ev.stopPropagation(); gregGhostRemove(svgEl);
    zug = { id: ev.pointerId, p: pos(ev), cx: ev.clientX, cy: ev.clientY, x: parseFloat(t.getAttribute('x')), y: parseFloat(t.getAttribute('y')), weg: false };
    try { r.setPointerCapture(ev.pointerId); } catch (x) {}
    hover(true);
  });
  r.addEventListener('pointermove', ev => {
    if (!zug || ev.pointerId !== zug.id) return;
    if (!zug.weg && Math.hypot(ev.clientX - zug.cx, ev.clientY - zug.cy) < 4) return;   // Zittern beim Tippen ist kein Ziehen
    zug.weg = true; const q = pos(ev);
    ntNoteMove(t, zug.x + q.x - zug.p.x, zug.y + q.y - zug.p.y); place();
  });
  r.addEventListener('pointercancel', () => { if (!zug) return; ntNoteMove(t, zug.x, zug.y); zug = null; place(); hover(false); });
  r.addEventListener('pointerup', ev => {
    if (!zug || ev.pointerId !== zug.id) return;
    ev.stopPropagation(); const weg = zug.weg; zug = null;
    if (!weg) {
      const jetzt = Date.now(), doppelt = jetzt - tipp < 450; tipp = doppelt ? 0 : jetzt;
      if (!doppelt) gregGst('Notiz: ziehen verschiebt sie, Doppelklick öffnet das Schreibfeld.');
      else setTimeout(() => gregEditComment(e), 60);   // erst nach dem Klick, sonst trifft er den Dialog
      return;
    }
    const x = parseFloat(t.getAttribute('x')), y = parseFloat(t.getAttribute('y')), n = gregFindNearestNoteOrdinal(score, x, y);
    if (n == null) return;
    const a = gregResolveAnchorPosition(score, n);
    gregPush();   // Verschieben ist eine Änderung: rückgängig machbar und wird gesichert
    e.anchorNoteIdx = n; e.dx = a ? x - a.x : 0; e.dy = a ? y - (e.pgUnsure ? a.lineTop - 32 : a.y) : 0;
    delete e.x; delete e.y;
    gregRefreshList();
  });
  t._grip = { el: r, place };
}


function gregInsertDropCapLetter() {
  const letterEl = document.getElementById('greg-dropcap-letter');
  const letter = letterEl ? letterEl.value.trim() : '';
  if (!letter) { gregGst('Bitte einen Buchstaben eingeben'); return; }
  gregPush();
  // In GABC: uppercase letter followed by () = standalone drop cap without notes
  gregEntries.push({type:'dropcapletter', text: letter.toUpperCase()});
  _gregPending = null;
  if (letterEl) letterEl.value = '';
  gregRefreshList();
  gregGst('Drop Cap "' + letter.toUpperCase() + '" eingefügt — nächster Eintrag beginnt die Melodie');
}

function gregInsertVers() {
  // ℣. is a standalone TextOnly element in GABC: ℣.()
  gregPush();
  gregAddEntries({type:'textonly', text:'℣.'});
  _gregPending = null;
  gregRefreshList();
  gregGst('℣. als eigenständiges Element eingefügt');
}

function gregInsertResp() {
  gregPush();
  gregAddEntries({type:'textonly', text:'℟.'});
  _gregPending = null;
  gregRefreshList();
  gregGst('℟. als eigenständiges Element eingefügt');
}
// Text ohne Noten auf der Textzeile (GABC «Text()»), z.B. «Roráte.» nach ℟.
function gregInsertTextOnly() {
  const sy = document.getElementById('greg-syllable');
  let t = sy && sy.value.trim() ? sy.value.trim() : (window.prompt('Text ohne Noten (erscheint in der Textzeile):', '') || '').trim();
  if (!t) return;
  t = t.replace(/[()]/g, '');
  gregPush();
  gregAddEntries({type:'textonly', text: t});
  if (sy) sy.value = '';
  _gregPending = null;
  gregRefreshList();
  gregGst('Text ohne Noten eingefügt: «' + t + '»');
}

