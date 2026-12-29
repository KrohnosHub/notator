// ── Klassisch 2b: Textspuren – Lage und Satz des Liedtexts ───────────
// Eine Textspur ist eine Strophe einer Stimme (Silben stehen an den Noten: e.ly[k]). Jede Spur hat eine Lage (sc.tx['Stimme.Strophe'].at):
//   oo über dem oberen System · ou unter dem oberen · mm Mitte zwischen den Systemen · uo über dem unteren · uu unter dem unteren
// abcjs bekommt nur unsichtbare Platzhalter für die Breite (w:-Zeile in Kleinstschrift); Zeilenhöhe, Lage, Trennstriche und
// Haltelinien setzt Notator selbst. Der nötige Platz wird mit %%vskip (je System) und %%sysstaffsep angefordert und nachgemessen.
const KL_AT = { oo: 'über dem oberen System', ou: 'unter dem oberen System', mm: 'in der Mitte', uo: 'über dem unteren System', uu: 'unter dem unteren System' };
// ab drei Systemen: jede Spur steht über oder unter dem System ihrer Stimme (oo, uu)
const KL_AT3 = { oo: 'über ihrem System', uu: 'unter ihrem System' };
const KL_AT1 = { oo: 'über den Noten', uu: 'unter den Noten' };
const KL_TX = { font: '"Palatino Linotype", Palatino, serif', size: 18, asc: 13, desc: 4.5, row: 21, pad: 5 };
const klStN = sc => Math.max(...sc.voices.map(v => v.st)) + 1;   // Zahl der Systeme
const klTwo = sc => klStN(sc) === 2;
const klAtNames = sc => [KL_AT1, KL_AT][klStN(sc) - 1] || KL_AT3;
// Zwischenraum einer Lage: [Nr. (0 = über dem obersten System), Platz: 0 am System darüber, 1 Mitte, 2 am System darunter]
function klSlot(sc, v, at) {
  const n = klStN(sc), s = sc.voices[v].st; if (n > 2) return at === 'oo' ? [s, 2] : [s + 1, 0];
  return at === 'oo' ? [0, 2] : at === 'uu' ? [n, 0] : [1, { ou: 0, mm: 1, uo: 2 }[at]];
}
// Lage einer Spur; ohne eigene Angabe wie die 1. Strophe der Stimme, sonst Mitte (oberes System) bzw. unten
function klTextAt(sc, v, k) {
  const t = sc.tx || {}, a = (t[v + '.' + k] || {}).at || (t[v + '.0'] || {}).at;
  if (!klTwo(sc)) return a === 'oo' || a === 'uo' ? 'oo' : 'uu';   // ein System oder mehr als zwei
  return KL_AT[a] ? a : sc.voices[v].st ? 'uu' : 'mm';
}
const klTextIt = (sc, v, k) => !!((sc.tx || {})[v + '.' + k] || {}).it;
function klTextSet(sc, v, k, o) {
  const t = sc.tx = sc.tx || {}, key = v + '.' + k, x = Object.assign({}, t[key], o); if (!x.it) delete x.it; if (!x.at) delete x.at;
  if (Object.keys(x).length) t[key] = x; else delete t[key]; if (!Object.keys(t).length) delete sc.tx;
}
// ganze Stimme an eine Lage
function klTextVoiceAt(sc, v, at) { for (let k = 0; k < 12; k++) if (sc.tx && sc.tx[v + '.' + k]) klTextSet(sc, v, k, { at: '' }); klTextSet(sc, v, 0, { at }); }
// Übliche Anordnungen: ein Text für alle bzw. jede Stimme ihren eigenen
const klAtSingle = sc => sc.voices.map(v => klTwo(sc) ? (v.st ? 'uu' : 'mm') : 'uu');
const klAtOwn = sc => sc.voices.map((v, i) => { const l = sc.voices.filter(x => x.st === v.st), up = l.length > 1 ? l.indexOf(v) === 0 : false; return klTwo(sc) ? (v.st ? (up ? 'uo' : 'uu') : (l.length > 1 && up ? 'oo' : 'ou')) : (up ? 'oo' : 'uu'); });

// Silbe zerlegen: «1. » hängt links hinaus, « *» rechts; mehrere Wörter auf einer Note (Rezitation) stehen linksbündig
function klSylParts(s) {
  const m = /^((?:(?:\d+\.|[℣℟]\.?|\*|†)\s+)*)(.*?)((?:\s+[*†])*)$/.exec(String(s || '').trim()) || ['', '', s, ''];
  const hy = /[-‐–]$/.test(m[2]), main = hy ? m[2].replace(/[-‐–]+$/, '') : m[2];
  return { pre: m[1].trim(), main, suf: m[3].trim(), hy, rec: /\s/.test(main) };
}
const _klCv = document.createElement('canvas').getContext('2d'), _klTw = new Map();
function klTextW(t, it, size) {
  const key = (it ? 'i' : 'n') + (size || '') + t; let w = _klTw.get(key);
  if (w == null) { _klCv.font = (it ? 'italic ' : '') + (size || KL_TX.size) + 'px ' + KL_TX.font; w = _klCv.measureText(t).width; if (_klTw.size > 4000) _klTw.clear(); _klTw.set(key, w); }
  return w;
}
// Platzhalter für eine Note: breiteste Silbe aller Spuren dieser Stimme → { w: zentriert, r: rechts davon }
const KL_WCH = '\u2060';
// Text eines Rezitationstons, der breiter ist als das Blatt, wird unter der Note auf mehrere Zeilen verteilt
let _klRecMax = 590;
function klRecRows(t, it) {
  if (klTextW(t, it) <= _klRecMax) return [t]; const out = []; let z = '';
  t.split(' ').forEach(w => { const n = z ? z + ' ' + w : w; if (z && klTextW(n, it) > _klRecMax) { out.push(z); z = w; } else z = n; }); out.push(z); return out;
}
function klTextHold(sc, v, ly, mehr) {
  let w = 0, r = 0;
  (ly || []).forEach((s, k) => {
    if (!s) return; const q = klSylParts(s), it = klTextIt(sc, v, k), a = q.rec ? Math.max(...klRecRows(q.main, it).map(z => klTextW(z, it))) : klTextW(q.main, it), end = q.suf ? klTextW(' ' + q.suf, it) : 0;
    if (q.rec) { r = Math.max(r, a + end + (q.hy ? 12 : 6)); w = Math.max(w, 26 + 2 * (q.pre ? klTextW(q.pre + ' ', it) : 0)); return; }   // linksbündig: links trotzdem ein Wortabstand
    w = Math.max(w, a + 2 * (q.pre ? klTextW(q.pre + ' ', it) : 0) + 2 * end + (q.hy ? 12 : 6));
  });
  return { w: w + 2 * (mehr || 0), r };
}
let _klHoldW = null;
function klHoldTokens(h) {
  // Breite je Zeichen einmal messen (Schriften unterscheiden sich je Gerät)
  if (!_klHoldW) _klHoldW = { m: Math.max(0.5, klTextW('m'.repeat(40), false, 30) / 40 / 30 * 3), i: Math.max(1, klTextW('i'.repeat(40), true, 30) / 40 / 30 * 16) };
  return { w: h.w ? 'm'.repeat(Math.max(1, Math.round(h.w / _klHoldW.m))) + ' ' : '* ', r: h.r ? '">' + KL_WCH + 'i'.repeat(Math.max(1, Math.round((h.r - 14) / _klHoldW.i))) + '"' : '' };
}

// Alle Silben eines Abschnitts mit Lage: [{ v, k, at, it, l: [{ x: {m, i, e, cont}, s, L, q }] }], nur Spuren mit Text
function klTextTracks(sc, g) {
  const p = sc.parts[g.pi], out = [], at = new Map(); g.lines.forEach(L => L.evs.forEach(q => at.set(q.v + '|' + q.m + '|' + q.i, { L, q })));
  sc.voices.forEach((_, v) => {
    const l = klSung(p, v); let n = 0; l.forEach(x => { if (x.e.ly) n = Math.max(n, x.e.ly.length); });
    // gem: Note gehört zum gemeinsamen Schluss aller Strophen, der bei l[gem] beginnt
    const gem = []; l.forEach((x, j) => { if (x.e.ga && x.e.ly && x.e.ly[0]) for (let q = j, z = klGemEnde(l, j); q < z; q++) gem[q] = j; });
    for (let k = 0; k < n; k++) { if (!l.some(x => x.e.ly && x.e.ly[k])) continue; out.push({ v, k, at: klTextAt(sc, v, k), it: klTextIt(sc, v, k), l: l.map((x, j) => Object.assign({ x, gem: gem[j], s: (x.e.ly && x.e.ly[k]) || '' }, at.get(v + '|' + x.m + '|' + x.i))) }); }
  });
  return out;
}
// Grenzen des Notenbilds je System und Notensystem (ohne Linien, Schlüssel, Striche)
function klInkOf(sc, g) {
  return g.lines.map(L => {
    const W = L.wrap, ink = L.staffs.map(S => ({ t: S.top, b: S.bot, an: [], ang: [], bx: [] }));
    if (W) W.querySelectorAll('[class*="abcjs-v"]').forEach(n => {
      const c = n.getAttribute('class'); if (/abcjs-(staff|bar|bracket|brace|staff-extra|annotation|chord)\b/.test(c)) return; const m = /abcjs-v(\d+)/.exec(c), vo = m && sc.voices[+m[1]], k = vo && ink[vo.st]; if (!k) return;
      const ang = (x, art) => { try { const b = x.getBBox(); if (b.width) k.ang.push({ n: x, art, x0: b.x, x1: b.x + b.width, t: b.y, b: b.y + b.height }); } catch (e) {} };
      if (/abcjs-dynamics\b/.test(c)) { ang(n, 'dy'); return; }
      // Hinweise über/unter einer Note stehen ausserhalb der Textzeile und zählen hier nicht
      const notes = Array.from(n.querySelectorAll('.abcjs-annotation')), ak = Array.from(n.querySelectorAll('.abcjs-chord')); ak.forEach(x => ang(x, 'ak'));
      (notes.length || ak.length ? Array.from(n.children).filter(x => notes.indexOf(x) < 0 && ak.indexOf(x) < 0) : [n]).forEach(x => { let b; try { b = x.getBBox(); } catch (e) { return; } if (!b.width && !b.height) return; const dy = +(/translate\([^,]+,\s*(-?[\d.]+)/.exec(x.getAttribute('transform') || '') || [0, 0])[1]; k.t = Math.min(k.t, b.y + dy); k.b = Math.max(k.b, b.y + b.height + dy); k.bx.push([b.x, b.x + b.width, b.y + dy]); });
      notes.forEach(x => { try { const b = x.getBBox(); k.an.push({ n: x, t: b.y, b: b.y + b.height, up: b.y < L.staffs[vo.st].top }); } catch (e) {} });
    });
    return ink;
  });
}
// Angaben über einem System stehen auf einer Zeile dicht über den Noten: Die Akkorde bestimmen sie, Lautstärke und kurze Hinweise («rit.») kommen daneben. Trifft
// die Lautstärke auf einen Akkord, rückt sie links davor (wie gedruckt: «p C»), ein Hinweis zur ersten Note der Zeile ebenso. Alles andere kommt über die Akkorde
// (Build 523, Meldung Matthias: Hinweise schoben die ganze Akkordreihe nach oben). abcjs setzt diese Zeichen teils auf die Notenhälse. Danach zählen sie zum Notenbild.
function klAngabenPlan(S, q, moves, L) {
  const up = q.an.filter(x => x.up); if (!q.ang.length && !up.length) return;
  const A = q.ang.filter(x => x.art === 'dy').concat(up.map(x => { const b = x.n.getBBox(); return { n: x.n, art: 'an', x0: b.x, x1: b.x + b.width, t: x.t, b: x.b }; }).sort((a, b) => a.x0 - b.x0)), C = q.ang.filter(x => x.art === 'ak'), fertig = [];
  const kopf = []; if (L && L.wrap) L.wrap.querySelectorAll('.abcjs-clef,.abcjs-key-signature,.abcjs-time-signature').forEach(n => { try { const b = n.getBBox(); if (b.width && b.y < S.bot && b.y + b.height > S.top) kopf.push([b.x, b.x + b.width, b.y]); } catch (e) {} });
  q.an = q.an.filter(x => !x.up); const bild = q.bx.concat(kopf), ueber = (x0, x1, bx) => Math.min(S.top, ...bx.filter(b => b[1] > x0 - 2 && b[0] < x1 + 2).map(b => b[2])) - 4;
  const setze = (x, dx, y) => { moves.push([x.n, y - x.b, dx]); fertig.push([x.x0 + dx, x.x1 + dx, y - (x.b - x.t), y]); };
  const reihe = C.length ? Math.min(...C.map(x => ueber(x.x0, x.x1, bild))) : null, hC = C.length ? C[0].b - C[0].t : 0, erste = L && L.fx ? L.fx + 14 : 0; C.forEach(x => setze(x, 0, reihe));
  A.forEach(x => {
    const h = x.b - x.t, platz = dx => { const a = x.x0 + dx, b = x.x1 + dx, y = Math.min(reihe == null ? 0 : x.art === 'dy' ? reihe - hC / 2 + h / 2 : reihe, ueber(a, b, bild)); return fertig.some(f => f[1] > a - 4 && f[0] < b + 4 && f[2] < y && f[3] > y - h) ? null : y; };
    if (reihe != null) {
      let y = platz(0), dx = 0;
      for (let n = 0; y == null && n < 5; n++) { const im = fertig.filter(f => f[1] > x.x0 + dx - 4 && f[0] < x.x1 + dx + 4); if (!im.length) break; const links = Math.min(...im.map(f => f[0])) - 5 - x.x1; if (x.art === 'dy' ? links > -44 && x.x0 + links >= S.x - 2 : x.x0 < erste && x.x0 + links >= S.x - 2) { dx = links; y = platz(dx); } else break; }
      if (y != null) { setze(x, dx, y); return; }
    }
    setze(x, 0, ueber(x.x0, x.x1, bild.concat(fertig)));
  });
  q.t = Math.min(q.t, ...fertig.map(b => b[2]));
}
// Platzbedarf und Grundlinien. Ergebnis: { need: { D, sk }, rows: [{ Spur-Nr. → y }], end }
function klTextPlan(sc, g, tracks, lay) {
  const T = KL_TX, ink = klInkOf(sc, g), N = klStN(sc), rows = [], ext = [], moves = [], gp = N > 2 ? [] : undefined; let D = 0;
  g.lines.forEach((L, li) => {
    const slot = Array.from({ length: N + 1 }, () => [[], [], []]), y = {}, K = ink[li], last = K.length - 1;
    tracks.forEach((t, n) => { if (t.l.some(x => x.L === L && x.s)) { const [a, b] = klSlot(sc, t.v, t.at); slot[a][b].push(n); } });
    const zl = n => Math.max(1, ...tracks[n].l.map(x => { if (x.L !== L || !x.s) return 1; const q = klSylParts(x.s); return q.rec ? klRecRows(q.main, tracks[n].it).length : 1; })), num = l => l.reduce((s, n) => s + zl(n), 0);
    const h = l => l.length ? num(l) * T.row + T.pad : 0, put = (l, base) => { let i = 0; l.forEach(n => { y[n] = base + i * T.row; i += zl(n); }); }, oo = slot[0][2], uu = slot[N][0];
    K.forEach((q, s) => klAngabenPlan(L.staffs[s], q, moves, L));
    // Hinweise zwischen den Systemen gelten als Notenbild; aussen rücken sie vor bzw. hinter die Textzeile
    K.forEach((q, s) => q.an.forEach(x => { if (!(x.up && s === 0) && !(!x.up && s === last)) { q.t = Math.min(q.t, x.t); q.b = Math.max(q.b, x.b); } }));
    const e = { t: K[0].t, b: K[last].b, tx: oo.length || uu.length };
    if (oo.length) { const lo = K[0].t - T.pad - T.desc; put(oo, lo - (num(oo) - 1) * T.row); e.t = lo - (num(oo) - 1) * T.row - T.asc; }
    if (uu.length) { put(uu, K[last].b + T.pad + T.asc); e.b = K[last].b + T.pad + num(uu) * T.row; }
    K[0].an.forEach(x => { if (!x.up) return; const dy = Math.min(0, e.t - 2 - x.b); if (dy && oo.length) moves.push([x.n, dy]); x.y = x.t + (oo.length ? dy : 0); }); K[last].an.forEach(x => { if (x.up) return; const dy = Math.max(0, e.b + 1 - x.t); if (dy && uu.length) moves.push([x.n, dy]); x.y2 = x.b + (uu.length ? dy : 0); });
    e.t = Math.min(e.t, ...K[0].an.filter(x => x.up).map(x => x.y)); e.b = Math.max(e.b, ...K[last].an.filter(x => !x.up).map(x => x.y2));
    for (let s = 1; s < N && L.staffs[s]; s++) {   // Zwischenraum zwischen System s − 1 und s
      const [ou, mm, uo] = slot[s], A = K[s - 1], B = K[s], Sa = L.staffs[s - 1], Sb = L.staffs[s], inner = h(ou) + h(mm) + h(uo);
      const eng = (A.b - Sa.bot) + (Sb.top - B.t), will = eng + inner + T.pad * 1.5;
      if (gp) { const war = (lay.gp && lay.gp[li] && lay.gp[li][s]) || 0, fehlt = Math.max(will, 34) - (Sb.top - Sa.bot); (gp[li] = gp[li] || [])[s] = fehlt > 0 ? war + Math.ceil(fehlt / 17) : fehlt < -20 ? Math.max(0, war - Math.floor(-fehlt / 17)) : war; }
      if (!inner) continue;
      if (!gp) D = Math.max(D, will);
      put(ou, A.b + T.pad + T.asc); put(uo, B.t - T.pad - T.desc - (num(uo) - 1) * T.row);
      if (mm.length) {
        const hh = num(mm) * T.row - (T.row - T.asc - T.desc), a = A.b + h(ou) + T.pad, b = B.t - h(uo) - T.pad, mid = (Sa.bot + Sb.top) / 2;
        put(mm, Math.max(a, Math.min(b - hh, mid - hh / 2)) + T.asc);
      }
    }
    rows.push(y); ext.push(e);
  });
  // senkrechter Platz über jedem System
  const meta = g.svg.querySelector('g.abcjs-meta-top'); let hb = 0; try { const b = meta && meta.getBBox(); if (b && b.height) hb = b.y + b.height; } catch (e) {}
  const sk = ext.map((e, i) => { if (ink[i][0].ang.length) e.tx = 1; const was = (lay.sk && lay.sk[i]) || 0, prev = i ? ext[i - 1] : null; if (prev ? !(e.tx || prev.tx) : !e.tx) return 0; const gap = e.t - (prev ? prev.b : hb); return Math.max(0, Math.round(was + (prev ? 15 : 8) - gap)); });
  return { need: { D: gp ? 8 : Math.ceil(D), sk, gp: gp && gp.map(l => Array.from(l || [], x => x || 0)) }, rows, moves, end: ext.length ? ext[ext.length - 1].b : 0 };
}
const KL_GEM_B = 9;   // Breite der geschweiften Klammer
// Stehen zwei Silben zu eng? → zusätzlicher Platz je Note { 'Stimme|Takt|Nr.': px } oder null. Die Platzhalter für abcjs sind je nach Schrift des Geräts nur ungefähr.
function klTextEng(g, tracks, add) {
  let neu = null;
  g.lines.forEach(L => tracks.forEach(t => {
    let vor = null; const sp = klTextW(' ', t.it);
    t.l.forEach((o, j) => {
      if (o.L !== L || !o.s || !o.q) return; const b = klTextBox(t, o, j); if (o.gem === j && tracks.some(z => z !== t && z.v === t.v && z.l.some((w, i) => i < j && w.L === L && w.s))) {
        // vor dem gemeinsamen Schluss: Platz für die Klammer nach der längsten Strophe
        const rechts = Math.max(...tracks.filter(z => z.v === t.v).map(z => { let e = 0; z.l.forEach((w, i) => { if (i < j && w.L === L && w.s && w.q) e = Math.max(e, klTextBox(z, w, i).x1); }); return e; })), zu = rechts + KL_GEM_B + 8 - b.x0;
        if (zu > 0.5) { neu = neu || Object.assign({}, add); const k = t.v + '|' + o.x.m + '|' + o.x.i; neu[k] = (neu[k] || 0) + zu + 0.5; } vor = { q: b.q, x1: b.x1 }; return;
      }
      const links = b.x0 - (b.q.pre ? klTextW(b.q.pre + ' ', t.it) : 0);
      if (vor) { const zu = vor.x1 + (vor.q.hy ? klTextW('-', t.it) + 4 : sp) - links; if (zu > 0.5) { neu = neu || Object.assign({}, add); const k = t.v + '|' + o.x.m + '|' + o.x.i; neu[k] = (neu[k] || 0) + zu + 0.5; } }
      vor = { q: b.q, x1: b.x1 + (b.q.suf ? klTextW(' ' + b.q.suf, t.it) : 0) };
    });
  }));
  return neu;
}
function klTextBox(t, o, j) {
  const q = klSylParts(o.s), rows = q.rec ? klRecRows(q.main, t.it) : [q.main], w = Math.max(...rows.map(z => klTextW(z, t.it))), melis = t.l[j + 1] && t.l[j + 1].x.cont && !q.pre, x0 = q.rec || (melis && w > 16) ? o.q.x - 1 : o.q.cx - w / 2;
  return { q, w, rows, x0, x1: x0 + w };
}
// Zeichnet die Silben, Trennstriche und Haltelinien
function klTextDraw(sc, g, tracks, plan) {
  const T = KL_TX, NS = 'http://www.w3.org/2000/svg'; g.texts = []; plan.moves.forEach(([n, dy, dx]) => n.setAttribute('transform', 'translate(' + (dx || 0).toFixed(1) + ',' + dy.toFixed(1) + ')'));
  g.lines.forEach((L, li) => {
    const G = document.createElementNS(NS, 'g'); G.setAttribute('class', 'kl-txg abcjs-l' + L.num); let any = false;
    const text = (x, y, s, t, anchor, dat) => {
      const n = document.createElementNS(NS, 'text'), at = { x: x.toFixed(2), y: y.toFixed(2), 'text-anchor': anchor || 'start', 'font-size': T.size, 'font-family': T.font, fill: 'currentColor', stroke: 'none', class: 'kl-tx' + (dat ? ' kl-syl' : '') };
      if (t.it) at['font-style'] = 'italic'; Object.keys(at).forEach(k => n.setAttribute(k, at[k])); n.dataset.v = t.v; n.dataset.k = t.k; if (dat) { n.dataset.m = dat.m; n.dataset.i = dat.i; }
      n.textContent = s; G.appendChild(n); any = true; return n;
    };
    tracks.forEach((t, n) => {
      const y0 = plan.rows[li][n]; if (y0 == null) return; let y = y0;
      const here = []; t.l.forEach((o, j) => { o.j = j; if (o.L === L && o.s && o.q) here.push(o); });
      // Gemeinsamer Schluss: mittig zwischen den Strophenzeilen dieses Systems, davor die Klammer
      const g1 = t.k ? null : t.l.find((o, j) => o.gem === j && o.L === L && o.q), reihen = g1 ? tracks.map((z, i) => ({ z, y: plan.rows[li][i] })).filter(q => q.y != null && q.z.v === t.v && q.z.l.some((w, i) => i < g1.j && w.L === L && w.s)) : [];
      const yG = reihen.length > 1 ? (Math.min(...reihen.map(q => q.y)) + Math.max(...reihen.map(q => q.y))) / 2 : y0, Y = o => o && o.gem != null && o.gem === (g1 || {}).j ? yG : y0;
      here.forEach(o => {
        y = Y(o); const b = o.box = klTextBox(t, o, o.j); b.rows.forEach((z, r) => text(b.x0, y + r * T.row, z, t, 'start', o.x));
        if (b.q.pre) text(b.x0 - klTextW(' ', t.it), y, b.q.pre, t, 'end'); if (b.q.suf) { text(b.x1 + klTextW(' ', t.it), y, b.q.suf, t); b.x1 += klTextW(' ' + b.q.suf, t.it); }
      });
      const hyw = klTextW('-', t.it), hyph = (a, b, end) => {
        const w = b - a; if (w < hyw + 2) { if (end) text(a + 1, y, '-', t); return; }
        if (end) { text(Math.min(a + 5, b - hyw), y, '-', t); return; }
        const c = Math.max(1, Math.round(w / 90)); for (let i = 0; i < c; i++) text(a + w * (i + 1) / (c + 1) - hyw / 2, y, '-', t);
      };
      here.forEach((o, i) => {
        y = Y(o); const nx = t.l.slice(o.j + 1).find(z => z.s);
        if (o.box.q.hy) { if (nx && nx.L === L) hyph(o.box.x1, here[i + 1].box.x0, false); else hyph(o.box.x1, L.x1, true); return; }
        if (!sc.hl) return;
        // Haltelinie unter dem Melisma der letzten Silbe eines Worts (nur auf Wunsch)
        let z = null; for (let j = o.j + 1; t.l[j] && t.l[j].x.cont && !t.l[j].s; j++) z = t.l[j];
        if (z && z.q) { const e = z.L === L ? z.q.x2 : L.x1 - 4, a = o.box.x1 + 3; if (e - a > 8) line(a, e, y + 1.5, t); }
      });
      // Fortsetzung aus dem vorigen System: Strich bzw. Linie am Zeilenanfang
      y = y0; const f = t.l.findIndex(o => o.L === L); if (f > 0) {
        let j = f - 1; while (j >= 0 && !t.l[j].s) j--; const pv = t.l[j];
        if (pv && !t.l[f].s) {
          if (klSylParts(pv.s).hy) { if (here[0]) hyph(L.x0, here[0].box.x0, false); }
          else if (sc.hl) { let z = null; for (let i = j + 1; t.l[i] && t.l[i].x.cont && !t.l[i].s; i++) if (t.l[i].L === L) z = t.l[i]; if (z && z.q && z.q.x2 - L.x0 > 8) line(L.x0, z.q.x2, y + 1.5, t); }
        }
      }
      if (reihen.length > 1) klammer(Math.max(...reihen.map(q => { let e = 0; q.z.l.forEach((w, i) => { if (i < g1.j && w.L === L && w.s && w.q) { const b = klTextBox(q.z, w, i); e = Math.max(e, b.x1 + (b.q.suf ? klTextW(' ' + b.q.suf, q.z.it) : 0)); } }); return e; })) + 3, Math.min(...reihen.map(q => q.y)), Math.max(...reihen.map(q => q.y)), t);
      else if (!t.k) {   // beginnt der gemeinsame Schluss erst im nächsten System, steht die Klammer am Ende der Strophenzeilen
        const n1 = t.l.find((o, j) => o.gem === j && o.L && o.L !== L && !t.l.slice(t.l.findIndex(w => w.L === L) + 1, j).some(w => w.L && w.L !== L)), rr = n1 && t.l.some(w => w.L === L) && n1.L.li === L.li + 1 ? tracks.map((z, i) => ({ z, y: plan.rows[li][i] })).filter(q => q.y != null && q.z.v === t.v) : [];
        if (rr.length > 1) klammer(Math.min(L.x1 - KL_GEM_B, Math.max(...rr.map(q => { let e = 0; q.z.l.forEach((w, i) => { if (w.L === L && w.s && w.q) e = Math.max(e, klTextBox(q.z, w, i).x1); }); return e; })) + 3), Math.min(...rr.map(q => q.y)), Math.max(...rr.map(q => q.y)), t);
      }
      g.texts.push({ L, v: t.v, k: t.k, at: t.at, y: y0 });
    });
    function klammer(x, oben, unten, t) {
      const a = oben - T.asc - 1, b = unten + T.desc + 1, m = (a + b) / 2, w = KL_GEM_B, h = w / 2, n = document.createElementNS(NS, 'path');
      Object.entries({ d: `M${x} ${a} Q${x + h} ${a} ${x + h} ${a + h * 1.4} L${x + h} ${m - h * 1.2} Q${x + h} ${m} ${x + w} ${m} Q${x + h} ${m} ${x + h} ${m + h * 1.2} L${x + h} ${b - h * 1.4} Q${x + h} ${b} ${x} ${b}`, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.2, class: 'kl-tx kl-gem' }).forEach(([k, v]) => n.setAttribute(k, v)); n.dataset.v = t.v; n.dataset.k = t.k; G.appendChild(n); any = true;
    }
    function line(x1, x2, y, t) { const n = document.createElementNS(NS, 'line'); Object.entries({ x1: x1.toFixed(1), x2: x2.toFixed(1), y1: y, y2: y, stroke: 'currentColor', 'stroke-width': 0.8, class: 'kl-tx' }).forEach(([k, v]) => n.setAttribute(k, v)); n.dataset.v = t.v; n.dataset.k = t.k; G.appendChild(n); any = true; }
    if (any && L.wrap) L.wrap.appendChild(G);
  });
  // unter dem letzten System: weitere Strophen nach unten, Blatt verlängern
  const mb = g.svg.querySelector('g.abcjs-meta-bottom'), h = parseFloat(g.svg.getAttribute('height')) || 0; let grow = 0;
  if (mb) { try { const b = mb.getBBox(); if (b.height) { grow = Math.max(0, plan.end + 16 - b.y); if (grow) mb.setAttribute('transform', 'translate(0,' + grow.toFixed(1) + ')'); } } catch (e) {} }
  if (!grow) grow = Math.max(0, plan.end + 8 - h); if (grow) g.svg.setAttribute('height', Math.ceil(h + grow));
}
