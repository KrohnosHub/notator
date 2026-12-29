// ── Klassisch 6: MusicXML einlesen und ausgeben ─────────────────────
const KL_XTYPES = { breve: 0, whole: 1, half: 2, quarter: 4, eighth: 8, '16th': 16, '32nd': 32 };
// Akkordarten: MusicXML-Name → Schreibweise nach dem Grundton
const KL_XKIND = { major: '', minor: 'm', dominant: '7', 'minor-seventh': 'm7', 'major-seventh': 'maj7', diminished: 'dim', 'diminished-seventh': 'dim7', augmented: 'aug', 'suspended-fourth': 'sus4', 'suspended-second': 'sus2', 'major-sixth': '6', 'minor-sixth': 'm6', 'dominant-ninth': '9' };
function klXmlImport(text) {
  const doc = new DOMParser().parseFromString(String(text || ''), 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Die Datei ist kein lesbares MusicXML.');
  const root = doc.documentElement; if (!root || root.nodeName !== 'score-partwise') throw new Error(root && root.nodeName === 'score-timewise' ? 'MusicXML «timewise» wird nicht unterstützt – bitte als «partwise» exportieren.' : 'Die Datei enthält keine MusicXML-Noten.');
  const kid = (n, t) => { for (const c of n.children) if (c.nodeName === t) return c; return null; }, kids = (n, t) => Array.from(n.children).filter(c => c.nodeName === t);
  const val = (n, t, d) => { const c = n && kid(n, t); return c ? c.textContent.trim() : d; }, hints = new Set();
  const names = {}; doc.querySelectorAll('part-list > score-part').forEach(s => { names[s.getAttribute('id')] = val(s, 'part-name', ''); });
  const streams = new Map(), staffClef = {}, M = [];                    // M[m] = { key, mt, bar, rs, len }
  kids(root, 'part').forEach((part, pi) => {
    let div = 1, slurOpen = {}, words = {}, dyn = {}, har = {};
    kids(part, 'measure').forEach((me, mi) => {
      const mm = M[mi] = M[mi] || { len: 0 }; let pos = 0; const last = {};
      if (me.getAttribute('implicit') === 'yes' && mi === 0) mm.implicit = true;
      Array.from(me.children).forEach(n => {
        const U = x => Math.round((+x || 0) / div * KL_Q);
        if (n.nodeName === 'attributes') {
          const d = +val(n, 'divisions', 0); if (d > 0) div = d;
          const k = kid(n, 'key'); if (k && kid(k, 'fifths')) mm.key = klInt(val(k, 'fifths', 0), -7, 7, 0);
          const t = kid(n, 'time'); if (t) mm.mt = kid(t, 'beats') ? [parseInt(val(t, 'beats', 4), 10) || 4, parseInt(val(t, 'beat-type', 4), 10) || 4] : null;
          kids(n, 'clef').forEach(c => { const id = pi + '|' + (c.getAttribute('number') || '1'); if (staffClef[id]) return; const s = val(c, 'sign', 'G'), o = +val(c, 'clef-octave-change', 0); staffClef[id] = s === 'F' ? 'bass' : o < 0 ? 'treble-8' : 'treble'; });
        } else if (n.nodeName === 'backup') pos -= U(val(n, 'duration', 0));
        else if (n.nodeName === 'forward') pos += U(val(n, 'duration', 0));
        else if (n.nodeName === 'barline') {
          const st = val(n, 'bar-style', ''), rp = kid(n, 'repeat'), left = n.getAttribute('location') === 'left';
          if (rp && rp.getAttribute('direction') === 'forward') mm.rs = 1; else if (rp) mm.bar = ':|'; else if (!left && !mm.bar) mm.bar = st === 'light-heavy' || st === 'heavy-heavy' ? '|]' : st === 'light-light' ? '||' : st === 'none' ? 'inv' : undefined;
          if (kid(n, 'ending')) hints.add('Klammern «1./2. Mal» sind nicht übernommen.');
        } else if (n.nodeName === 'harmony') {
          const q = (el, k) => { const st = el && val(el, k + '-step', ''), a = el ? Math.round(+val(el, k + '-alter', 0)) || 0 : 0; return !/^[A-G]$/.test(st) ? '' : st === 'B' ? (a < 0 ? 'B' : a > 0 ? 'His' : 'H') : st + (a > 0 ? 'is' : a < 0 ? (st === 'E' || st === 'A' ? 's' : 'es') : ''); };
          const g = q(kid(n, 'root'), 'root'), b = q(kid(n, 'bass'), 'bass'), kd = kid(n, 'kind'), art = kd ? (kd.getAttribute('text') != null ? kd.getAttribute('text') : KL_XKIND[kd.textContent.trim()] || '') : '';
          const c = g && (klChordTxt(g + art + (b ? '/' + b : '')) || klChordTxt(g)); if (c) har[val(n, 'staff', '1')] = c;
        } else if (n.nodeName === 'direction') { const d = n.querySelector('dynamics'), dn = d && d.firstElementChild && d.firstElementChild.nodeName; if (dn && KL_DYN.indexOf(dn) >= 0) dyn[val(n, 'staff', '1')] = dn; const w = Array.from(n.querySelectorAll('words')).map(x => x.textContent.trim()).filter(Boolean).join(' '); if (w && pi === 0 && !pos && !mm.title && n.querySelector('words[font-weight="bold"]') && (!mi || (M[mi - 1] || {}).bar === '||')) mm.title = klTxt(w, 200); else if (w) words[val(n, 'staff', '1')] = { w, u: n.getAttribute('placement') === 'below' }; }
        else if (n.nodeName === 'note') {
          if (kid(n, 'grace')) { hints.add('Vorschlagsnoten sind nicht übernommen.'); return; }
          if (kid(n, 'cue')) return;
          const staff = val(n, 'staff', '1'), vc = val(n, 'voice', '1'), id = pi + '|' + staff + '|' + vc, dur = U(val(n, 'duration', 0));
          const pn = kid(n, 'pitch'), t = pn && { s: 7 * (+val(pn, 'octave', 4)) + 'CDEFGAB'.indexOf(val(pn, 'step', 'C')), a: Math.round(+val(pn, 'alter', 0)) || 0 };
          if (kid(n, 'chord')) { const e = last[id]; if (e && t && e.p) { e.p.push(t); e.p.sort((x, y) => klMidi(x.s, x.a) - klMidi(y.s, y.a)); } return; }
          const e = {}; const ty = val(n, 'type', ''), tm = kid(n, 'time-modification'), dots = kids(n, 'dot').length;
          if (KL_XTYPES[ty] != null) { e.d = KL_XTYPES[ty]; if (dots) e.dt = Math.min(2, dots); }
          if (tm) { if (+val(tm, 'actual-notes', 0) % 3 === 0 && +val(tm, 'normal-notes', 0) % 2 === 0) e.tu = 1; else hints.add('Besondere Notengruppen (Quintolen usw.) sind nur angenähert.'); }
          const rest = kid(n, 'rest'); let list = [e];
          if (e.d == null || (rest && rest.getAttribute('measure') === 'yes')) { const sp = klSplitLen(dur || KL_Q); list = sp.length ? sp.map(x => Object.assign({}, x)) : [{ d: 4 }]; }
          if (t) list.forEach((x, k) => { x.p = [Object.assign({}, t)]; if (k < list.length - 1) x.tie = 1; }); else list.forEach(x => { x.r = 1; if (n.getAttribute('print-object') === 'no') x.hid = 1; });
          const f = list[0], z = list[list.length - 1];
          if (kids(n, 'tie').some(x => x.getAttribute('type') === 'start')) z.tie = 1;
          const no = Array.from(n.querySelectorAll('notations'));
          no.forEach(q => { q.querySelectorAll('slur').forEach(s => { const k = id; if (s.getAttribute('type') === 'start') slurOpen[k] = true; if (s.getAttribute('type') === 'stop') slurOpen[k] = false; }); if (q.querySelector('fermata')) z.fm = 1; const bm = q.querySelector('breath-mark'); if (q.querySelector('caesura')) z.br = 3; else if (bm) z.br = bm.textContent.trim() === 'tick' ? 2 : 1; });
          if (slurOpen[id] && t) list.forEach(x => { if (!x.tie) x.sl = 1; });
          kids(n, 'lyric').forEach((l, k) => {
            const nr = parseInt(l.getAttribute('number'), 10), vi = nr > 0 && nr < 13 ? nr - 1 : k, tx = kids(l, 'text').map(x => x.textContent).join(' ').trim(), sy = val(l, 'syllabic', 'single'); if (!tx) return;
            if (l.getAttribute('placement') === 'above') (f.lo = f.lo || [])[vi] = 1; if (l.querySelector('text[font-style="italic"]')) (f.lk = f.lk || [])[vi] = 1; f.ly = f.ly || []; f.ly[vi] = tx.replace(/-+$/, '') + (sy === 'begin' || sy === 'middle' || /-$/.test(tx) ? '-' : '');
          });
          if (f.ly) f.ly = Array.from(f.ly, x => x || '');
          if (t && n.getAttribute('color') && !/^#?(000000|ff000000)$/i.test(n.getAttribute('color'))) f.q = 1;         // vom Notenleser als unsicher markiert
          const ort = /^(\d{1,2}) (\d{1,4})$/.exec(n.getAttribute('ort') || ''); if (t && ort) f.xp = [0, +ort[1], +ort[2]];   // vom Notenleser: System und Lage im Blatt
          if (words[staff]) { f.an = words[staff].w; if (words[staff].u) f.anu = 1; delete words[staff]; }
          if (har[staff]) { f.ak = har[staff]; delete har[staff]; } if (t && dyn[staff]) { f.dy = dyn[staff]; delete dyn[staff]; }   // Lautstärke über einer Pause gilt ab der nächsten Note
          if (!streams.has(id)) streams.set(id, { id, pi, staff, vc, ms: [], n: 0, name: names[part.getAttribute('id')] || '' });
          const S = streams.get(id); (S.ms[mi] = S.ms[mi] || []).push({ on: pos, l: list }); if (t) S.n += list.length;
          last[id] = f; pos += dur || list.reduce((s, x) => s + klLen(x), 0);
          mm.len = Math.max(mm.len, pos);
        }
      });
    });
  });
  let L = Array.from(streams.values()).filter(s => s.n);
  if (!L.length) throw new Error('In der Datei stehen keine Noten.');
  // Notenleser: Oft liest er beide Stimmen eines Systems als Doppelgriffe und nur einzelne Noten als zweite Stimme. Auf jedem System mit
  // überwiegend Doppelgriffen kommen deshalb alle Stimmen in eine (jede Note an den Ton, der an ihrer Stelle klingt); getrennt wird danach.
  const gelesen = !!root.querySelector('note[ort]');
  if (gelesen) Array.from(new Set(L.map(s => s.pi + '|' + s.staff))).forEach(id => {
    const V = L.filter(s => s.pi + '|' + s.staff === id).sort((a, b) => b.n - a.n), o = V[0], ns = [].concat(...o.ms.filter(Boolean)).filter(x => x.l[0].p);
    if (V.length < 2 || ns.filter(x => x.l[0].p.length > 1).length < ns.length * 0.3) return;
    V.slice(1).forEach(s => s.ms.forEach((m, i) => (m || []).forEach(x => {
      const t = x.l[0]; if (!t.p) return; const l = o.ms[i] = o.ms[i] || [], len = q => q.l.reduce((a, e) => a + klLen(e), 0), y = l.find(q => q.on === x.on && q.l[0].p) || l.find(q => q.l[0].p && q.on < x.on && q.on + len(q) > x.on);
      if (y) { y.l.forEach(e => { t.p.forEach(z => { if (!e.p.some(w => w.s === z.s)) e.p.push(Object.assign({}, z)); }); e.p.sort((a, b) => klMidi(a.s, a.a) - klMidi(b.s, b.a)); }); if (t.q || y.on !== x.on || y.l[0].p.length > 2) y.l[0].q = 1; return; }
      const r = l.findIndex(q => !q.l[0].p && q.on <= x.on && q.on + len(q) > x.on); if (r >= 0) l.splice(r, 1); t.q = 1; l.push(x);        // dort steht sonst nichts oder eine Pause
    })));
    L = L.filter(s => s === o || !V.includes(s));
  });
  // Dasselbe bei anderen Dateien nur, wenn jede einzelne Note genau zu einer Einzelnote passt – diese gehören zu den Einzelnoten an derselben Stelle
  L.slice().forEach(s => {
    const o = L.find(x => x !== s && x.pi === s.pi && x.staff === s.staff); if (!o || !L.includes(s) || L.filter(x => x.pi === s.pi && x.staff === s.staff).length !== 2 || s.n > o.n) return;
    const all = x => [].concat(...x.ms.filter(Boolean)), ns = all(o).filter(x => x.l[0].p), few = [];
    const two = ns.filter(x => x.l[0].p.length === 2).length; if (two < ns.length * 0.2) return;
    if (!s.ms.every((m, i) => (m || []).every(x => { if (!x.l[0].p) return true; const y = (o.ms[i] || []).find(q => q.on === x.on && q.l[0].p && q.l[0].p.length === 1 && x.l[0].p.length === 1); if (y) few.push([y, x]); return !!y; }))) return;
    if (two + few.length < ns.length * 0.5) return;
    few.forEach(([y, x]) => y.l.forEach(e => { e.p.push(Object.assign({}, x.l[0].p[0])); e.p.sort((a, b) => klMidi(a.s, a.a) - klMidi(b.s, b.a)); if (x.l[0].q) e.q = 1; }));
    L = L.filter(x => x !== s);
  });
  // Ereignisse je Takt der Reihe nach; Lücken als unsichtbare Pausen
  L.forEach(s => { s.ev = M.map((_, m) => { const out = []; let at = 0; (s.ms[m] || []).sort((a, b) => a.on - b.on).forEach(x => { if (x.on - at >= 6) klSplitLen(x.on - at).forEach(q => out.push(Object.assign({ r: 1, hid: 1 }, q))); out.push(...x.l); at = Math.max(at, x.on) + x.l.reduce((a, q) => a + klLen(q), 0); }); return out; }); });
  // Zwei Stimmen als Doppelgriffe auf einem System: in Ober- und Unterstimme trennen
  L = [].concat(...L.map(s => {
    const ns = [].concat(...s.ev).filter(e => e.p), alone = L.filter(x => x.pi === s.pi && x.staff === s.staff).length === 1;
    const mehr = ns.filter(e => e.p.length > 2).length, zwei = ns.filter(e => e.p.length > 1).length;
    if (!alone || zwei < ns.length * (gelesen ? 0.3 : 0.5) || (gelesen ? mehr > ns.length * 0.4 : mehr) || L.length >= KL_MAXV) return [s];
    const cut = up => Object.assign({}, s, { vc: s.vc + (up ? 'a' : 'b'), ev: s.ev.map(m => m.map(e => { const c = JSON.parse(JSON.stringify(e)); if (c.p) { c.p = up ? c.p.slice(-1) : c.p.slice(0, Math.max(1, c.p.length - 1)); if (c.p.length > 1) c.q = 1; } if (!up) { delete c.ly; delete c.an; delete c.ak; delete c.dy; delete c.fm; } return c; })) });
    return [cut(true), cut(false)];
  }));
  if (L.length > KL_MAXV) { hints.add('Die Datei hat ' + L.length + ' Stimmen – übernommen sind die acht mit den meisten Noten.'); const keep = new Set(L.slice().sort((a, b) => b.n - a.n).slice(0, KL_MAXV)); L = L.filter(s => keep.has(s)); }
  const stOf = s => s.pi + '|' + s.staff, G = Array.from(new Set(L.map(stOf))), clef = id => staffClef[id] || 'treble';
  let sys = id => G.length <= KL_MAXST ? G.indexOf(id) : (G.some(g => clef(g) === 'bass') && clef(G[0]) !== 'bass' ? (clef(id) === 'bass' ? 1 : 0) : (G.indexOf(id) >= G.length / 2 ? 1 : 0));
  // auf einem System die höhere Stimme zuerst (Notenleser nummerieren teils umgekehrt)
  const mean = s => { let n = 0, q = 0; s.ev.forEach(m => m.forEach(e => (e.p || []).forEach(t => { n++; q += klMidi(t.s, t.a); }))); return n ? q / n : 0; };
  L = L.map((s, i) => ({ s, i, st: sys(stOf(s)), g: G.indexOf(stOf(s)), h: mean(s) })).sort((a, b) => a.st - b.st || a.g - b.g || b.h - a.h || a.i - b.i).map(x => Object.assign(x.s, { st: x.st }));
  const nSt = Math.max(...L.map(s => s.st)) + 1, cnt = Array.from({ length: Math.max(2, nSt) }, (_, k) => L.filter(s => s.st === k).length), tief = clef(stOf(L.find(s => s.st === nSt - 1))) === 'bass', bass1 = L.some(s => s.st === 1 && clef(stOf(s)) === 'bass');
  let std = null;
  if (nSt > 2) std = tief ? { '1,1,1': 's_a_b', '1,2,2': 'osatb', '1,1,1,1': 's_a_t_b' }[cnt.join()] || null : null;
  else if (cnt[0] === 2 && cnt[1] === 2 && bass1) std = clef(stOf(L[0])) === 'treble-8' ? 'ttbb' : 'satb'; else if (cnt[0] === 2 && cnt[1] === 1 && bass1) std = 'sab'; else if (cnt[0] === 1 && cnt[1] === 1) std = bass1 ? 'sb' : 'ss'; else if (cnt[0] === 2 && !cnt[1] && clef(stOf(L[0])) === 'treble') std = 'sa'; else if (L.length === 1) std = clef(stOf(L[0])) === 'bass' ? 'b1' : 's1';
  const useNames = kids(root, 'part').length === L.length && L.length > 1 && L.every(s => s.name && !/^(part|musicxml|piano|klavier|staff|instr)/i.test(s.name));
  const voices = L.map((s, i) => { const two = cnt[s.st] > 1, k = L.filter(x => x.st === s.st).indexOf(s), d = std && KL_SETS[std].v[i]; return {
    n: useNames ? s.name : d ? d[0] : 'Stimme ' + (i + 1), k: useNames ? s.name.replace(/[^A-Za-zÄÖÜäöü0-9]/g, '').slice(0, 1).toUpperCase() + (s.name.match(/\d/) || [''])[0] : d ? d[1] : String(i + 1), st: s.st,
    clef: clef(stOf(L.find(x => x.st === s.st))), stem: !two ? 'auto' : k === 0 ? 'up' : 'down' }; });
  // Abschnitte: neue Tonart oder Taktart beginnt einen neuen
  const work = kid(root, 'work'), sc = { v: 1, set: std || 'satb', title: val(work, 'work-title', '') || val(root, 'movement-title', ''), voices, parts: [], tempo: 72, size: 740, sub: '', more: '', le: (Array.from(root.querySelectorAll('identification > creator')).find(c => /^(lyricist|poet)$/.test(c.getAttribute('type') || '')) || { textContent: '' }).textContent.trim(),
    comp: (Array.from(root.querySelectorAll('identification > creator')).find(c => c.getAttribute('type') === 'composer') || { textContent: '' }).textContent.trim() };
  const snd = root.querySelector('sound[tempo]'); if (snd) sc.tempo = klInt(snd.getAttribute('tempo'), 20, 240, 72);
  let key = 0, mt = [4, 4], seen = false; const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  M.forEach(m => { if (m.key == null) m.key = key; if (m.mt === undefined) m.mt = seen ? mt : null; if (m.mt) seen = true; key = m.key; mt = m.mt; });
  const changes = f => M.filter((m, i) => i && !same(f(m), f(M[i - 1]))).length, off = M.filter((m, i) => i && i < M.length - 1 && m.mt && m.len && Math.abs(m.len - m.mt[0] * 192 / m.mt[1]) > 1).length;
  if (seen && ((M.length > 3 && off > (M.length - 2) * 0.4) || changes(m => m.mt) > Math.max(6, M.length / 4))) { M.forEach(m => { m.mt = null; }); hints.add('Die Takte passen nicht zur angegebenen Taktart – übernommen ohne Taktart (änderbar unter «Stück …»).'); }
  M.forEach((m, i) => {
    let p = sc.parts[sc.parts.length - 1];
    if (!p || m.title || m.key !== p.key || !same(m.mt, p.mt)) { p = { t: m.title || '', key: m.key, mt: m.mt, pu: 0, ms: [] }; sc.parts.push(p); }
    const o = { v: L.map(s => s.ev[i]), bar: m.bar || '|' }; if (m.rs) o.rs = 1;
    // Endet eine Stimme vor den anderen (gemeinsame Pause steht nur einmal im Blatt): mit unsichtbarer Pause auffüllen, sonst gälte der Takt als unvollständig
    if (m.mt) o.v.forEach(l => { const t = klSum(l); if (l.length && m.len - t >= 6) klSplitLen(m.len - t).forEach(q => l.push(Object.assign({ r: 1, hid: 1 }, q))); });
    if (!p.ms.length && p.mt && m.len > 0 && m.len < klMeter(p) - 1 && M[i + 1]) p.pu = m.len;
    p.ms.push(o);
  });
  sc.parts.forEach((p, i) => { const q = p.ms[p.ms.length - 1]; if (q.bar === (i === sc.parts.length - 1 ? '|]' : '||')) q.bar = '|'; });   // Schluss- und Doppelstrich setzt Notator selbst
  // Lage und Kursiv des Liedtexts: je Stimme und Strophe, was bei den meisten Silben steht
  voices.forEach((vo, v) => { for (let k = 0; k < 12; k++) { let n = 0, up = 0, it = 0; sc.parts.forEach(p => p.ms.forEach(m => m.v[v].forEach(e => { if (e.ly && e.ly[k]) { n++; if (e.lo && e.lo[k]) up++; if (e.lk && e.lk[k]) it++; } }))); if (!n) continue; const o = {}; if (up * 2 > n) o.at = vo.st && klTwo(sc) ? 'uo' : 'oo'; else if (k && klTextAt(sc, v, k) !== (vo.st || !klTwo(sc) ? 'uu' : 'mm')) o.at = vo.st || !klTwo(sc) ? 'uu' : 'mm'; if (it * 2 > n) o.it = 1; klTextSet(sc, v, k, o); } });
  return { score: klNorm(sc), hints: Array.from(hints) };
}

// ── Ausgabe: ein Part je System, Stimmen über <backup> ──
function klXmlExport(sc) {
  const esc = clXmlEsc, tyName = d => Object.keys(KL_XTYPES).find(k => KL_XTYPES[k] === d), staves = Array.from(new Set(sc.voices.map(v => v.st)));
  let x = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="3.1">\n' +
    '<work><work-title>' + esc(sc.title) + '</work-title></work>\n<identification>' + (sc.comp ? '<creator type="composer">' + esc(sc.comp) + '</creator>' : '') + (sc.le ? '<creator type="lyricist">' + esc(sc.le) + '</creator>' : '') + '<encoding><software>Notator</software></encoding></identification>\n<part-list>' +
    (staves.length > 1 ? '<part-group type="start" number="1"><group-symbol>bracket</group-symbol><group-barline>yes</group-barline></part-group>' : '') +
    staves.map((s, i) => '<score-part id="P' + (i + 1) + '"><part-name>' + esc(sc.voices.filter(v => v.st === s).map(v => v.n).join(' / ')) + '</part-name></score-part>').join('') + (staves.length > 1 ? '<part-group type="stop" number="1"/>' : '') + '</part-list>\n';
  staves.forEach((st, si) => {
    x += '<part id="P' + (si + 1) + '">\n'; let nr = 0; const vs = sc.voices.map((v, i) => i).filter(i => sc.voices[i].st === st), prev = {}, tied = {}, slur = {};
    sc.parts.forEach((p, pi) => {
      let n = p.ms.length; while (n > 1 && klEmptyM(p.ms[n - 1])) n--;
      p.ms.slice(0, n).forEach((m, mi) => {
        const pick = mi === 0 && p.pu > 0; nr++; x += '<measure number="' + (nr) + '"' + (pick ? ' implicit="yes"' : '') + '>';
        if (mi === 0) {
          x += '<attributes>' + (nr === 1 ? '<divisions>' + KL_Q + '</divisions>' : '') + '<key><fifths>' + p.key + '</fifths></key>' + (p.mt ? '<time><beats>' + p.mt[0] + '</beats><beat-type>' + p.mt[1] + '</beat-type></time>' : '<time><senza-misura/></time>') +
            (nr === 1 ? (() => { const c = sc.voices[vs[0]].clef; return '<clef>' + (c === 'bass' ? '<sign>F</sign><line>4</line>' : '<sign>G</sign><line>2</line>' + (c === 'treble-8' ? '<clef-octave-change>-1</clef-octave-change>' : '')) + '</clef>'; })() : '') + '</attributes>';
          if (nr === 1 && si === 0) x += '<sound tempo="' + sc.tempo + '"/>';
          if (p.t && si === 0) x += '<direction placement="above"><direction-type><words font-weight="bold">' + esc(p.t) + '</words></direction-type></direction>';
        }
        if (m.rs) x += '<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>';
        const len = Math.max(...m.v.map(klSum)) || klCap(p, mi) || KL_Q * 4; let back = 0;
        vs.forEach((v, k) => {
          if (back) x += '<backup><duration>' + back + '</duration></backup>'; let pos = 0; const tup = klTuplets(m.v[v]); let tEnd = -1;
          m.v[v].forEach((e, i) => {
            const du = Math.round(klLen(e)); pos += du;
            if (e.ak) { const g = w => { const m = /^([A-H])(is|es|s|#|b)?(.*)$/i.exec(w); if (!m) return null; const l = m[1].toUpperCase(); return { s: l === 'H' ? 'B' : l, a: (l === 'B' ? -1 : 0) + (m[2] ? (/is|#/.test(m[2]) ? 1 : -1) : 0), r: m[3] + (m[1] !== l && !/^m/.test(m[3]) ? 'm' : '') }; }, [o, u] = e.ak.split('/').map(g);
              if (o) x += '<harmony><root><root-step>' + o.s + '</root-step>' + (o.a ? '<root-alter>' + o.a + '</root-alter>' : '') + '</root><kind text="' + esc(o.r) + '">' + (Object.keys(KL_XKIND).find(k => KL_XKIND[k] === o.r) || 'other') + '</kind>' + (u ? '<bass><bass-step>' + u.s + '</bass-step>' + (u.a ? '<bass-alter>' + u.a + '</bass-alter>' : '') + '</bass>' : '') + '</harmony>'; }
            if (e.dy) x += '<direction placement="above"><direction-type><dynamics><' + e.dy + '/></dynamics></direction-type><voice>' + (k + 1) + '</voice></direction>';
            if (e.an) x += '<direction placement="' + (e.anu ? 'below' : 'above') + '"><direction-type><words font-style="italic">' + esc(e.an) + '</words></direction-type><voice>' + (k + 1) + '</voice></direction>';
            const heads = e.r ? [null] : e.p, tIn = tied[v] || [];
            heads.forEach((t, j) => {
              const ti = t && tIn.some(y => y.s === t.s && y.a === t.a);
              x += '<note' + (e.hid ? ' print-object="no"' : '') + '>' + (j ? '<chord/>' : '') + (t ? '<pitch><step>' + 'CDEFGAB'[t.s % 7] + '</step>' + (t.a ? '<alter>' + t.a + '</alter>' : '') + '<octave>' + Math.floor(t.s / 7) + '</octave></pitch>' : '<rest/>') + '<duration>' + du + '</duration>' +
                (ti ? '<tie type="stop"/>' : '') + (e.tie ? '<tie type="start"/>' : '') + '<voice>' + (k + 1) + '</voice><type>' + tyName(e.d) + '</type>' + '<dot/>'.repeat(e.dt || 0) + (e.tu ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : '') + (t && sc.voices[v].stem !== 'auto' ? '<stem>' + sc.voices[v].stem + '</stem>' : '');
              let no = (ti ? '<tied type="stop"/>' : '') + (e.tie ? '<tied type="start"/>' : '');
              if (!j) { if (t && slur[v] && !e.sl) { no += '<slur type="stop" number="1"/>'; slur[v] = false; } else if (t && e.sl && !slur[v]) { no += '<slur type="start" number="1"/>'; slur[v] = true; }
                if (tup[i]) { no += '<tuplet type="start" bracket="no"/>'; tEnd = i + tup[i] - 1; } if (i === tEnd) no += '<tuplet type="stop"/>';
                if (e.fm) no += '<fermata/>'; if (e.br && e.br !== 9) no += '<articulations>' + (e.br === 3 ? '<caesura/>' : e.br === 2 ? '<breath-mark>tick</breath-mark>' : '<breath-mark/>') + '</articulations>'; }
              if (no) x += '<notations>' + no + '</notations>';
              if (!j && e.ly) e.ly.forEach((s, q) => { if (!s) return; const hy = /-$/.test(s), was = prev[v + '|' + q]; x += '<lyric number="' + (q + 1) + '" placement="' + (/o$/.test(klTextAt(sc, v, q)) ? 'above' : 'below') + '"><syllabic>' + (was ? (hy ? 'middle' : 'end') : (hy ? 'begin' : 'single')) + '</syllabic>' + (klTextIt(sc, v, q) ? '<text font-style="italic">' : '<text>') + esc(s.replace(/-+$/, '')) + '</text></lyric>'; prev[v + '|' + q] = hy; });
              x += '</note>';
            });
            tied[v] = e.tie ? e.p : null;
          });
          if (pos < len) x += '<forward><duration>' + Math.round(len - pos) + '</duration></forward>'; back = Math.round(Math.max(len, pos));
        });
        let b = m.bar; if (b === '|' && mi === n - 1) b = pi === sc.parts.length - 1 ? '|]' : '||';
        if (b !== '|') x += '<barline location="right"><bar-style>' + { '||': 'light-light', '|]': 'light-heavy', ':|': 'light-heavy', inv: 'none' }[b] + '</bar-style>' + (b === ':|' ? '<repeat direction="backward"/>' : '') + '</barline>';
        x += '</measure>\n';
      });
    });
    x += '</part>\n';
  });
  return x + '</score-partwise>\n';
}

// ── Dateien: .musicxml/.xml und gepackt .mxl ──
function klUnzipXml(buf) {
  const d = new DataView(buf), u = new Uint8Array(buf); let e = buf.byteLength - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) return Promise.reject(new Error('Die .mxl-Datei ist beschädigt.'));
  const n = d.getUint16(e + 10, true); let o = d.getUint32(e + 16, true); const F = {};
  for (let i = 0; i < n && o + 46 <= buf.byteLength && d.getUint32(o, true) === 0x02014b50; i++) {
    const me = d.getUint16(o + 10, true), cs = d.getUint32(o + 20, true), nl = d.getUint16(o + 28, true), xl = d.getUint16(o + 30, true), cl = d.getUint16(o + 32, true), lo = d.getUint32(o + 42, true);
    F[new TextDecoder().decode(u.subarray(o + 46, o + 46 + nl))] = { me, cs, lo }; o += 46 + nl + xl + cl;
  }
  const rd = f => { const s = f.lo + 30 + d.getUint16(f.lo + 26, true) + d.getUint16(f.lo + 28, true), b = u.slice(s, s + f.cs); return (f.me === 0 ? Promise.resolve(b) : ntStreamBytes(b, new DecompressionStream('deflate-raw'))).then(klDecodeXml); };
  const any = Object.keys(F).find(k => /\.(musicxml|xml)$/i.test(k) && !/^META-INF/i.test(k)), c = F['META-INF/container.xml'];
  return (c ? rd(c).then(t => { const m = /full-path="([^"]+)"/.exec(t); return m && F[m[1]] ? m[1] : any; }) : Promise.resolve(any)).then(k => { if (!k) throw new Error('In der .mxl-Datei stehen keine Noten.'); return rd(F[k]); });
}
function klDecodeXml(b) { b = b instanceof Uint8Array ? b : new Uint8Array(b); return new TextDecoder(b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : 'utf-8').decode(b); }
function klXmlFile() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.musicxml,.xml,.mxl,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml';
  i.onchange = () => { const f = i.files[0]; if (!f) return; f.arrayBuffer().then(b => new Uint8Array(b)[0] === 0x50 && new Uint8Array(b)[1] === 0x4b ? klUnzipXml(b) : klDecodeXml(b)).then(t => klImportXmlText(t, f.name.replace(/\.(musicxml|xml|mxl)$/i, ''))).catch(e => showModal('MusicXML', 'Nicht lesbar: ' + e.message)); };
  i.click();
}
// Seiten zu einem Stück: gleiche Besetzung für alle (so viele Stimmen je System wie auf der vollsten Seite), jede Stimme bleibt auf ihrem System
function klSeitenVereinen(L) {
  const N = Math.max(...L.map(klStN)), K = Array.from({ length: N }, (_, k) => k);
  // Seite mit weniger Systemen: ein einzelnes nach dem Schlüssel (Bass unten), sonst sind es die unteren (Chor ohne Oberstimme)
  const st = q => { const m = klStN(q); return q.voices.map(v => m === N ? v.st : m === 1 ? (v.clef === 'bass' ? N - 1 : 0) : v.st + N - m); }, n = K.map(k => Math.max(0, ...L.map(q => st(q).filter(x => x === k).length)));
  while (n.reduce((a, b) => a + b, 0) > KL_MAXV) n[n.indexOf(Math.max(...n))]--;
  const passt = q => K.every(k => st(q).filter(x => x === k).length === n[k]), b = L.find(passt), set = { '2,2': 'satb', '2,1': 'sab', '1,1': 'sb', '2,0': 'sa', '1,0': 's1', '1,2,2': 'osatb', '1,1,1': 's_a_b', 2: 'sa', 1: 's1' }[n.join()];
  const r = Object.assign({}, L[0], { parts: [], set: b ? b.set : set || L[0].set, voices: b ? b.voices.map((v, i) => Object.assign({}, v, { st: st(b)[i] })) : set ? KL_SETS[set].v.map(klVoice) : null });
  if (!r.voices) { r.voices = []; K.forEach(k => { const v = [].concat(...L.map(q => q.voices.filter((_, i) => st(q)[i] === k))); for (let i = 0; i < n[k]; i++) r.voices.push({ n: 'Stimme ' + (r.voices.length + 1), k: String(r.voices.length + 1), st: k, clef: (v[0] || {}).clef || (k && k === N - 1 ? 'bass' : 'treble'), stem: n[k] < 2 ? 'auto' : i ? 'down' : 'up' }); }); }
  L.forEach(q => {
    const s = st(q), ziel = q.voices.map((_, v) => { const k = s.slice(0, v).filter(x => x === s[v]).length, o = r.voices.map((x, i) => i).filter(i => r.voices[i].st === s[v]); return o[Math.min(k + (s[v] && s[v] === N - 1 ? Math.max(0, o.length - s.filter(x => x === s[v]).length) : 0), o.length - 1)]; });   // unten zuerst der Bass
    q.parts.forEach((p, k) => { r.parts.push(Object.assign({}, p, { ms: p.ms.map(m => { const v = r.voices.map(() => []); m.v.forEach((e, i) => { if (!v[ziel[i]].length) v[ziel[i]] = e; }); return Object.assign({}, m, { v }); }) }));
      // Seitenwechsel ist kein neuer Abschnitt: gleiche Tonart und Taktart → läuft weiter
      const i = r.parts.length - 2; if (!k && i >= 0 && !p.t && klPartFits(r.parts[i], r.parts[i + 1])) klPartGlue(r.parts, i); });
  });
  return r;
}
const klKoepfe = sc => sc.parts.reduce((a, p) => a + p.ms.reduce((b, m) => b + m.v.reduce((c, v) => c + v.reduce((d, e) => d + (e.p ? e.p.length : 0), 0), 0), 0), 0);
// text: eine Datei oder mehrere Seiten (weitere Seiten werden angehängt; bei gleicher Tonart und Taktart laufen sie im selben Abschnitt weiter)
function klImportXmlText(text, name, read, blatt) {
  let r; const log = [];
  try {
    const l = [].concat(text).map((t, i) => { try { const x = klXmlImport(t); log.push({ seite: i + 1, gelesen: (t.match(/<pitch>/g) || []).length, koepfe: klKoepfe(x.score), stimmen: x.score.voices.map(v => v.k + v.st).join(' '), abschnitte: x.score.parts.length, takte: x.score.parts.reduce((a, p) => a + p.ms.length, 0), hinweise: x.hints }); return x; } catch (e) { log.push({ seite: i + 1, fehler: e.message }); if (![].concat(text)[1]) throw e; return null; } });
    // eine Seite ohne Noten darf den Rest nicht verhindern; die Seitennummer im Blatt bleibt
    l.forEach((x, i) => { if (x) x.score.parts.forEach(p => p.ms.forEach(m => m.v.forEach(v => v.forEach(e => { if (e.xp) e.xp[0] = i; })))); });
    const da = l.filter(Boolean); if (!da.length) throw new Error('Auf keiner Seite stehen Noten.');
    r = { score: da.length > 1 ? klSeitenVereinen(da.map(x => x.score)) : da[0].score, hints: Array.from(new Set([].concat(...da.map(x => x.hints)))) };
    const leer = log.filter(x => x.fehler).map(x => x.seite); if (leer.length) r.hints.unshift((leer.length > 1 ? 'Die Seiten ' : 'Die Seite ') + leer.join(', ') + ' liess' + (leer.length > 1 ? 'en' : '') + ' sich nicht übernehmen.');
    if (blatt) r.score.blatt = blatt; const vor = klKoepfe(r.score); r.score = klNorm(r.score); const weg = vor - klKoepfe(r.score); if (weg > 0) r.hints.unshift(weg + ' Noten liessen sich nicht übernehmen (zu viele Abschnitte oder Töne).');
    if (read) klLog('uebernahme', { name, blatt: blatt || '', seiten: log, stimmen: r.score.voices.map(v => v.k + v.st).join(' '), koepfe: klKoepfe(r.score), hinweise: r.hints });
  } catch (e) { if (read) klLog('uebernahme', { name, seiten: log, fehler: e.message }); return Promise.reject(e); }
  return klConfirmDiscard().then(ok => {
    if (!ok) return false; const ausDatei = !r.score.title; if (ausDatei) r.score.title = klTxt(name, 200);
    klLoadScore(r.score, {}); kl._dateiTitel = ausDatei ? r.score.title : null; kl.base = null; klSetMode(read || !ntStartsInView() ? 'edit' : 'view'); klScheduleAutosave();
    let n = 0, q = 0; r.score.parts.forEach(p => p.ms.forEach(m => m.v.forEach(v => v.forEach(e => { if (e.p) n++; if (e.q) q++; }))));
    klGst('Eingelesen: ' + n + ' Noten, ' + r.score.voices.length + ' Stimme(n) – noch nicht gespeichert.');
    const hin = r.hints.filter(Boolean), noten = read && (log.length > 1 ? log.length + ' Seiten, ' : '') + Math.min(klKoepfe(r.score), log.reduce((a, x) => a + (x.gelesen || 0), 0)) + ' Noten. ' + (q ? q + ' Stellen sind unsicher und orange markiert: Der Knopf «⚠» oben springt von Stelle zu Stelle.' : 'Keine Note gilt als unsicher.') + ' Bitte mit dem Original vergleichen, auch die nicht markierten Noten.';
    const melden = () => showModal(read ? 'Gelesenes Blatt übernommen' : 'MusicXML eingelesen', [read ? noten + (blatt ? ' Als Nächstes kann Notator Liedtext, Akkorde und Vortragsangaben vom Blatt lesen.' : ' Den Text ergänzt du unter «Text …».') : ''].concat(hin).filter(Boolean).join('\n\n'), read && blatt ? [{ label: '📝 Text und Angaben lesen …', fn: () => { closeModal(); klTextLesenDialog(); } }, { label: 'Später', fn: closeModal }] : undefined);
    // Mit Zugang zur KI gleich weiterlesen (Wunsch Matthias 28.12.2026), sonst wie bisher in zwei Schritten
    if (read && blatt && klTextGleich() && (ntKiOwnKey() || ntKiToken())) klTextLesenDialog({ noten: [noten].concat(hin).join('\n\n'), sonst: melden });
    else if (hin.length || read) melden();
    return true;
  });
}
function klXmlDownload() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([klXmlExport(kl.sc)], { type: 'application/vnd.recordare.musicxml+xml' })); a.download = klFileBase() + '.musicxml'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); klGst('MusicXML heruntergeladen – lesbar in MuseScore, Sibelius, Finale, Dorico.');
}
