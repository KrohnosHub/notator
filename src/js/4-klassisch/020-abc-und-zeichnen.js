// ── Klassisch 2: ABC erzeugen und mit abcjs zeichnen ────────────────
const KL_CLEF_BOTTOM = { treble: 30, bass: 18, 'treble-8': 23 };   // Stufe der untersten Notenlinie
const klAbcText = (t, max) => klTxt(t, max || 300).replace(/[\\%]/g, ' ').replace(/\s+/g, ' ').trim();
// Zeilen unter dem Titel: Untertitel (auch mehrere Zeilen), Überschrift des ersten Abschnitts
const klKopfUnter = sc => String(sc.sub || '').split('\n').concat(sc.parts[0].t || '').map(x => klAbcText(x)).filter(Boolean);
function klAbcFrac(units) {
  let a = Math.round(units), b = KL_Q; const g = (x, y) => y ? g(y, x % y) : x, k = g(a, b); a /= k; b /= k;
  return (a === 1 && b > 1 ? '' : a === 1 ? '' : a) + (b > 1 ? '/' + b : '');
}
function klAbcPitch(s, a, showAcc) {
  const o = Math.floor(s / 7), L = 'CDEFGAB'[((s % 7) + 7) % 7];
  return (showAcc ? { '-2': '__', '-1': '_', 0: '=', 1: '^', 2: '^^' }[a] : '') + (o >= 5 ? L.toLowerCase() + "'".repeat(o - 5) : L + ','.repeat(4 - o));
}
// Triolen gruppieren: Index der ersten Note → Anzahl
function klTuplets(evs) {
  const out = {}; let st = -1, sum = 0, min = 1e9;
  const close = i => { if (st >= 0) out[st] = i - st; st = -1; sum = 0; min = 1e9; };
  evs.forEach((e, i) => {
    if (!e.tu) { close(i); return; }
    if (st < 0) st = i;
    const n = klNominal(e); sum += n; min = Math.min(min, n);
    if (sum >= 3 * min && sum % (3 * min) === 0) close(i + 1);
  });
  close(evs.length); return out;
}

// Einen Abschnitt als ABC. lines: [[von, bis, t0, t1], …] Taktbereiche je Zeile; t0/t1 = Zeitpunkt im ersten/letzten Takt, wenn ein überlanger Takt geteilt ist. Ergebnis { abc, map: [{ c0, c1, m, v, i }] }
function klPartAbc(sc, pi, lines, o) {
  o = o || {};
  const p = sc.parts[pi], nv = sc.voices.length, map = [], multi = nv > 1, lay = o.lay || {};
  let abc = 'X:' + (pi + 1) + '\n';
  if (!o.bare) {
    if (pi === 0) { const u = klKopfUnter(sc); if (klAbcText(sc.title) || u.length) abc += 'T:' + (klAbcText(sc.title) || ' ') + '\n'; u.forEach(x => { abc += 'T:' + x + '\n'; }); if (klAbcText(sc.le)) abc += 'R:' + klAbcText(sc.le) + '\n'; if (klAbcText(sc.comp)) abc += 'C:' + klAbcText(sc.comp) + '\n'; }
    else if (klAbcText(p.t)) abc += 'T:' + klAbcText(p.t) + '\n';
  }
  abc += 'M:' + (p.mt ? p.mt[0] + '/' + p.mt[1] : 'none') + '\nL:1/4\n';
  const SY = []; sc.voices.forEach((v, i) => (SY[v.st] = SY[v.st] || []).push(i));
  if (multi) { const q = SY.filter(Boolean).map(a => a.length > 1 ? '(' + a.map(i => 'v' + i).join(' ') + ')' : 'v' + a[0]); abc += '%%score ' + (q.length > 1 ? '[' + q.join(' ') + ']' : q[0]) + '\n'; }
  sc.voices.forEach((v, i) => { abc += 'V:v' + i + ' clef=' + v.clef + (v.stem !== 'auto' ? ' stem=' + v.stem : '') + '\n'; });
  abc += 'K:' + ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'][p.key + 7] + '\n';
  abc = abc.replace('L:1/4\n', 'L:1/4\n%%vocalspace 0\n%%dynamic above\n%%volume above\n' + (lay.D ? '%%sysstaffsep ' + (lay.D * 0.75).toFixed(1) + '\n' : ''));
  const lastP = pi === sc.parts.length - 1;
  let lastM = p.ms.length - 1; if (o.ghost != null) lastM = Math.min(lastM, o.ghost - 1);
  const beat = p.mt && p.mt[1] === 8 && p.mt[0] % 3 === 0 && p.mt[0] > 3 ? 72 : KL_Q;
  const hasLy = sc.voices.map((_, v) => klSeq(p, v).some(x => x.e.ly));
  const tieIn = Array(nv).fill(null);                       // übergebundene Töne aus dem vorigen Takt
  const slur = Array(nv).fill(false);
  lines.forEach(([a, b, t0, t1], li) => {
    if (lay.sk && lay.sk[li]) abc += '%%vskip ' + lay.sk[li] + '\n';
    for (let v = 0; v < nv; v++) {
      let t = multi ? '[V:v' + v + '] ' : '';
      let w = '', any = false;
      // ab drei Systemen: Platz unter diesem System als unsichtbare Textzeilen (jede Zeile und jeder Zwischenraum für sich); an der untersten Stimme, bei der oberen zählt abcjs nur eine Zeile
      const nl = lay.gp && lay.gp[li] && !sc.voices.some((q, k) => k > v && q.st === sc.voices[v].st) ? lay.gp[li][sc.voices[v].st + 1] || 0 : 0; let raum = nl ? '"_' + Array(nl).fill(KL_WCH).join('\\n') + '"' : '';
      const base = abc.length;
      for (let m = a; m <= b; m++) {
        const ms = p.ms[m] || klMeasure(nv), evs = ms.v[v];
        const cap = m >= p.ms.length ? (klMeter(p) || KL_Q * 4) : klCap(p, m);
        const want = Math.max(cap && ms.v.every(x => klSum(x) <= cap) && (klEmptyM(ms) || m < lastM) ? cap : 0, ...ms.v.map(klSum)) || (klMeter(p) || KL_Q * 4);
        const von = m === a && t0 ? t0 : 0, bis = m === b && t1 != null ? t1 : Infinity;
        if (ms.rs && !von) { if (m === a) t += '|: '; else t = t.replace(/(:\||\|\]|\|\||\[\|\]|\|)\s*$/, x => /^:/.test(x) ? ':: ' : '|: '); }
        const acc = {}, cls = {}; const tup = klTuplets(evs); let pos = m === 0 && p.pu > 0 && p.mt ? klMeter(p) - p.pu : 0, tupPos = null, zeit = 0;
        evs.forEach((e, i) => {
          const z0 = zeit; zeit += klLen(e);
          if (z0 < von - 0.01 || z0 >= bis - 0.01) {   // steht in einer anderen Zeile; Vorzeichen im Takt gelten weiter
            if (z0 < von) { pos += klLen(e); if (!e.r) e.p.forEach(x => { if (x.a !== (acc[x.s] != null ? acc[x.s] : klKeyAlt(p.key, x.s))) { acc[x.s] = x.a; cls[((x.s % 7) + 7) % 7] = x.a; } }); }
            return;
          }
          const nom = klNominal(e), len = klLen(e);
          // Balken: Leerzeichen trennt – an jeder Zählzeit, vor/nach Pausen und längeren Noten
          const pe = evs[i - 1], short = nom < KL_Q && !e.r, pShort = pe && !pe.r && klNominal(pe) < KL_Q;
          const inTup = tupPos != null && i < tupPos;
          if (i && !(short && pShort && !e.nb && (inTup || e.vb || Math.abs(pos % beat) > 0.01))) t += ' ';
          if (tup[i]) { t += '(3:2:' + tup[i]; tupPos = i + tup[i]; }
          if (e.sl && !slur[v]) { t += '('; slur[v] = 'neu'; }
          const hold = !e.r && e.ly ? klHoldTokens(klTextHold(sc, v, e.ly, (lay.add || {})[v + '|' + m + '|' + i])) : null; if (hold) t += hold.r;
          t += raum; raum = '';
          if (e.an) t += (e.anu ? '"_' : '"^') + klAbcText(e.an, 80).replace(/"/g, '') + '"';
          if (e.ak) t += '"' + e.ak.replace(/["\\^_<>@]/g, '') + '"';
          if (e.dy) t += '!' + e.dy + '!';
          if (e.fm) t += '!fermata!';
          if (e.br === 1) t += '!breath!';
          if (e.r && slur[v]) { t = t.replace(/\s*$/, ')$&'); slur[v] = false; }
          const c0 = base + t.length;
          if (e.r) t += (e.hid ? 'x' : 'z') + klAbcFrac(nom);
          else {
            const toks = e.p.map(x => {
              const k = klKeyAlt(p.key, x.s), c = ((x.s % 7) + 7) % 7, cur = acc[x.s] != null ? acc[x.s] : k;
              const held = i === 0 && tieIn[v] && tieIn[v].some(y => y.s === x.s && y.a === x.a);
              // Vorzeichen zeigen, wenn nötig – auch zur Erinnerung, wenn dieselbe Stufe in anderer Oktave verändert wurde
              const show = !held && (x.a !== cur || (cls[c] != null && cls[c] !== x.a));
              if (show || !held) { acc[x.s] = x.a; if (x.a !== k || cls[c] != null) cls[c] = x.a; }
              return klAbcPitch(x.s + (sc.voices[v].clef === 'treble-8' ? 7 : 0), x.a, show);
            });
            t += (toks.length > 1 ? '[' + toks.join('') + ']' : toks[0]) + klAbcFrac(nom);
            if (hold && hold.w !== '* ') any = true; w += hold ? hold.w : '* ';
          }
          map.push({ c0, c1: base + t.length, m, v, i });
          if (slur[v] && slur[v] !== 'neu' && !e.sl) { t += ')'; slur[v] = false; }
          if (slur[v] === 'neu') slur[v] = true;
          if (e.tie) t += '-';
          if (!e.r) tieIn[v] = null;
          if (e.tie) tieIn[v] = e.p;
          pos += len;
        });
        if (bis < Infinity) { t += ' '; continue; }                  // der Takt geht in der nächsten Zeile weiter: kein Taktstrich
        if (evs.length) { const le = evs[evs.length - 1]; tieIn[v] = le.tie ? le.p : null; }
        const fill = want - klSum(evs);
        if (m >= p.ms.length) t += 'x/4 y90 ';                       // Leertakt zum Weiterschreiben: kurz, damit die Wiedergabe nicht darauf wartet
        else if (fill > 0.01) { t += (evs.length ? ' ' : '') + raum + 'x' + klAbcFrac(fill); raum = ''; }
        let bar = m >= p.ms.length ? '|' : ms.bar;
        if (m === lastM && bar === '|') bar = lastP ? '|]' : '||';
        t += ' ' + (bar === 'inv' ? '[|]' : bar) + ' ';
      }
      if (slur[v] === true && b >= lastM && t1 == null) { t = t.replace(/(\s*\S+\s*)$/, ')$1'); slur[v] = false; }   // offener Bogen am Schluss
      abc += t.replace(/\s+$/, '') + '\n';
      if (hasLy[v] && any) abc += 'w: ' + w.trim() + '\n';
    }
  });
  if (!o.bare && lastP && sc.more) sc.more.split('\n').forEach((l, i, arr) => { if (l.trim() || i < arr.length - 1) abc += 'W:' + (klAbcText(l, 400) || ' ') + '\n'; });
  return { abc, map };
}

const KL_FONT = '"Palatino Linotype", Palatino, serif ';
// Schriftgrösse, bei der ein Titel auf das Blatt passt (abcjs bricht Titel nicht um, zu lange waren links und rechts abgeschnitten)
let _klTitelCtx = null;
function klTitelPt(text, pt, width) {
  if (!text) return pt; _klTitelCtx = _klTitelCtx || document.createElement('canvas').getContext('2d'); _klTitelCtx.font = '100px ' + KL_FONT;
  return Math.max(6, Math.min(pt, Math.floor(0.96 * width / (_klTitelCtx.measureText(text).width / 100 * 4 / 3) * 2) / 2));
}
function klAbcOpts(width, titel, unter) {
  return { add_classes: true, staffwidth: width, paddingleft: 10, paddingright: 10, paddingtop: 10, paddingbottom: 6,
    format: { titlefont: KL_FONT + klTitelPt(titel, 19, width), subtitlefont: KL_FONT + klTitelPt(unter, 13, width), composerfont: KL_FONT + '12 italic', infofont: KL_FONT + '12 italic', vocalfont: KL_FONT + '2.25', wordsfont: KL_FONT + '14', annotationfont: KL_FONT + '12 italic', gchordfont: KL_FONT + '13', measurefont: KL_FONT + '10 italic', stretchlast: 0.6 } };
}

// Natürliche Breite jedes Takts (einmal ohne Umbruch gesetzt) → Zeilen so wählen, dass alle etwa gleich voll sind
const _klWCache = new Map();
function klBreakLines(sc, pi, width, nM, ghost) {
  const p = sc.parts[pi];
  const key = JSON.stringify([_klRecMax, sc.voices, p.key, p.mt, p.pu, p.ms, nM]);
  let W = _klWCache.get(key);
  if (!W) {
    const r = klPartAbc(sc, pi, [[0, nM - 1]], { bare: true, ghost });
    const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-30000px;top:0;visibility:hidden'; document.body.appendChild(host);
    try {
      const o = klAbcOpts(100); o.format = Object.assign({}, o.format, { stretchlast: false });
      const t = ABCJS.renderAbc(host, r.abc, o)[0];
      const vs = (((t.lines || [])[0] || {}).staff || []).map(s => s.voices[0]).filter(Boolean);
      let first = null; const ends = [], xs = {}; vs.concat(...(((t.lines || [])[0] || {}).staff || []).map(s => s.voices.slice(1))).forEach(vc => vc.forEach(el => { if (el.el_type !== 'note' || !el.abselem) return; const q = r.map.find(k => el.startChar <= k.c0 && el.endChar > k.c0); if (q) xs[q.v + '|' + q.m + '|' + q.i] = el.abselem.x; }));
      (vs[0] || []).forEach(el => { const x = el.abselem ? el.abselem.x : null; if (x == null) return; if (el.el_type === 'note' && first == null) first = x; if (el.el_type === 'bar' && first != null) ends.push(x + (el.abselem.w || 1)); });
      W = { head: first || 60, xs, ends, first, w: ends.map((x, i) => x - (i ? ends[i - 1] : first)) };
    } catch (e) { console.warn(e); W = { head: 60, w: [] }; } finally { host.remove(); }
    if (_klWCache.size > 40) _klWCache.clear();
    _klWCache.set(key, W);
  }
  // Einheiten sind Takte; ein Takt, der breiter ist als das Blatt (Psalmodie ohne Taktstriche, langer Text), zerfällt an gemeinsamen Notenanfängen.
  // Ohne Taktart darf jeder Takt geteilt werden, damit keine halbleeren Zeilen entstehen – am liebsten nach einem Satzzeichen, ungern mitten im Wort oder kurz vor/nach dem Strich
  const room = Math.max(120, width - W.head), U = [];
  for (let m = 0; m < nM; m++) {
    const w = Math.max(20, W.w[m] || 120), cut = (p.ms[m] ? klCuts(p.ms[m]) : []).filter(c => c.lb || w > room || !p.mt); if (!cut.length) { U.push({ m, w, end: true, t0: 0 }); continue; }
    const x0 = m ? W.ends[m - 1] : W.first, x1 = W.ends[m]; let px = x0, pt = 0;
    cut.forEach(c => { const x = Math.min(...c.at.map(([v, i]) => W.xs[v + '|' + m + '|' + i]).filter(q => q != null)) - 12; if (!isFinite(x) || x <= px) return; U.push({ m, w: x - px, t0: pt, t1: c.t, mal: c.wort ? (w > room ? 0.35 : 1.2) : w > room ? 0.08 : (c.satz ? 0.05 : 0.12) + (c.rand ? 0.15 : 0), fz: c.lb }); px = x; pt = c.t; });
    U.push({ m, w: Math.max(10, x1 - px), end: true, t0: pt });
  }
  // bester Umbruch: kleinste Summe der quadrierten Lücken; feste Umbrüche (br) werden eingehalten
  const n = U.length, best = Array(n + 1).fill(Infinity), from = Array(n + 1).fill(0); best[0] = 0;
  for (let i = 0; i < n; i++) {
    if (best[i] === Infinity) continue;
    let s = 0;
    for (let j = i; j < n; j++) {
      s += U[j].w; if (s > room && j > i) break;
      const end = j === n - 1, forced = U[j].fz || (U[j].end && p.ms[U[j].m] && p.ms[U[j].m].br), gap = Math.max(0, room - s) / room;
      const cost = best[i] + ((forced ? 0 : end ? gap * gap * 0.35 : gap * gap) + 0.02) + (forced ? 0 : U[j].mal || 0);
      if (cost < best[j + 1]) { best[j + 1] = cost; from[j + 1] = i; }
      if (forced) break;
    }
  }
  const out = []; for (let j = n; j > 0; j = from[j]) { const a = U[from[j]], b = U[j - 1]; out.unshift(a.t0 || !b.end ? [a.m, b.m, a.t0, b.end ? undefined : b.t1] : [a.m, b.m]); }
  return out;
}
// Mögliche Umbruchstellen in einem Takt: Zeitpunkte, an denen in keiner Stimme eine Note weiterklingt und kein Bogen, keine Triole und kein Balken getrennt wird → [{ t, at: [[Stimme, Nr.]], wort: mitten im Wort }]
function klCuts(ms) {
  const T = ms.v.map(v => { let t = 0; return v.map(e => { const z = t; t += klLen(e); return z; }); }), used = ms.v.map((v, k) => k).filter(k => ms.v[k].length), out = []; if (!used.length) return out;
  T[used[0]].slice(1).forEach(t => {
    const at = used.map(k => [k, T[k].findIndex(z => Math.abs(z - t) < 0.01)]);
    if (at.some(([k, i]) => i < 1 && t < klSum(ms.v[k]) - 0.01)) return; const da = at.filter(([, i]) => i > 0);
    if (da.some(([k, i]) => { const a = ms.v[k][i - 1], b = ms.v[k][i]; return a.tie || a.sl || (a.tu && b.tu) || (!a.r && !b.r && !b.nb && klNominal(a) < KL_Q && klNominal(b) < KL_Q); })) return;
    const li = Math.max(...da.map(([k, i]) => { let j = i - 1; while (j > 0 && !ms.v[k][j].ly) j--; return (ms.v[k][j].ly || []).some(s => /[.,;:!?…][»”"')]*$/.test(s)) ? 1 : 0; }), 0), nr = Math.min(...da.map(([k, i]) => Math.min(i, ms.v[k].length - i)));
    out.push({ t, at: da, lb: da.some(([k, i]) => ms.v[k][i].lb), satz: !!li, rand: nr < 2, wort: da.some(([k, i]) => { let j = i - 1; while (j > 0 && !ms.v[k][j].ly) j--; return (ms.v[k][j].ly || []).some(s => /[-‐–]$/.test(s)); }) });
  });
  return out;
}
// Wie endet Zeile li? 'seite' | 'fest' | 'auto' | 'teil' (nächster Abschnitt) | '' (Schluss)
function klLineEnd(sc, g, li) {
  const L = g.lines[li], p = sc.parts[g.pi], ms = p.ms[L.b]; if (!ms) return ''; if (li === g.lines.length - 1) return g.pi < sc.parts.length - 1 ? 'teil' : '';
  let k = L.t1 == null ? ms.br || 0 : 0; if (L.t1 != null) ms.v.forEach(l => { let t = 0; l.forEach(e => { if (Math.abs(t - L.t1) < 0.01 && e.lb) k = Math.max(k, e.lb); t += klLen(e); }); });
  return k === 2 ? 'seite' : k ? 'fest' : 'auto';
}
// Höhenbereiche der Zeilen (System samt Text) in Bildkoordinaten: für PDF und Seitenvorschau. brk = Zeilen, die eine neue Seite beginnen
function klLineZones(sc, g) {
  const svg = g.svg, vb = svg.viewBox && svg.viewBox.baseVal, y0 = (vb && vb.y) || 0, Z = {};
  svg.querySelectorAll('[class*="abcjs-l"]').forEach(n => { const m = /abcjs-l(\d+)/.exec(n.getAttribute('class') || ''); if (!m) return; try { const b = n.getBBox(); if (!b.width && !b.height) return; const z = Z[m[1]] || (Z[m[1]] = { top: Infinity, bottom: -Infinity }); z.top = Math.min(z.top, b.y - y0); z.bottom = Math.max(z.bottom, b.y + b.height - y0); } catch (e) {} });
  const k = Object.keys(Z).filter(x => isFinite(Z[x].top)); return { boxes: k.map(x => Z[x]), brk: g.lines.map((L, li) => li && klLineEnd(sc, g, li - 1) === 'seite' ? k.indexOf(String(L.num)) : -1).filter(i => i >= 0) };
}
// Zeile, in der die Stelle (Takt m, Zeit t) steht
const klLineAt = (g, m, t) => g.lines.find(L => m >= L.a && m <= L.b && (m > L.a || t >= (L.t0 || 0) - 0.01) && (m < L.b || L.t1 == null || t < L.t1 - 0.01));

const _klLay = new Map();   // zuletzt nötige Abstände je Abschnitt
// Zeichnet alle Abschnitte in host. o: { width, edit } → { tunes, geo }
function klDraw(host, sc, o) {
  Array.from(host.children).forEach(n => { if (!/nt-paper/.test(n.className)) n.remove(); }); _klRecMax = Math.max(160, o.width - 150);
  const tunes = [], geo = [];
  sc.parts.forEach((p, pi) => {
    let nM = p.ms.length; while (!o.edit && nM > 1 && klEmptyM(p.ms[nM - 1])) nM--;
    const real = nM; if (o.edit && pi === o.active && klGhostMeasure(p)) nM++;
    const lines = klBreakLines(sc, pi, o.width, nM, real);
    const div = document.createElement('div'); div.className = 'kl-tune'; div.setAttribute('data-part', pi); div.style.position = 'relative'; host.appendChild(div);
    // Platz für den Text: mit den zuletzt gemessenen Abständen setzen, nachmessen, bei Abweichung nochmals setzen
    const lk = (host.id || '-') + '|' + pi; let lay = _klLay.get(lk) || {}, t, g, tr, plan;
    for (let n = 0; n < 6; n++) {
      const r = klPartAbc(sc, pi, lines, { ghost: real, lay });
      const un = pi ? [] : klKopfUnter(sc); t = ABCJS.renderAbc(div, r.abc, klAbcOpts(o.width, klAbcText(pi ? sc.parts[pi].t : sc.title), un.sort((a, b) => b.length - a.length)[0]))[0]; div.style.height = 'auto'; div.style.overflow = 'visible';
      const svg = div.querySelector('svg'); if (!svg) return;
      svg.querySelectorAll('.abcjs-lyric').forEach(x => x.remove()); svg.querySelectorAll('.abcjs-annotation').forEach(x => { if (x.textContent.indexOf(KL_WCH) >= 0) x.remove(); });
      g = klGeometry(sc, pi, t, r, svg, lines); klTidy(sc, g); tr = klTextTracks(sc, g); plan = klTextPlan(sc, g, tr, lay);
      const eng = klTextEng(g, tr, lay.add), w = Object.assign(plan.need, { add: eng || lay.add }), same = !eng && JSON.stringify(w.gp) === JSON.stringify(lay.gp) && Math.abs((w.D || 0) - (lay.D || 0)) < 2 && w.sk.every((x, i) => Math.abs(x - ((lay.sk || [])[i] || 0)) < 2); if (same) break; lay = w;
    }
    _klLay.set(lk, lay); klTextDraw(sc, g, tr, plan);
    if (typeof clTightenHeader === 'function') clTightenHeader(g.svg);
    tunes.push(t); geo.push(g);
  });
  return { tunes, geo };
}
// Leerer Takt zum Weiterschreiben, sobald der letzte Takt voll ist (nur in der Bearbeitung, wird nicht gespeichert)
function klGhostMeasure(p) {
  if (!p.mt) return false;
  const m = p.ms.length - 1;
  return p.ms[m].v.some(v => v.length && klSum(v) >= klCap(p, m) - 0.01);
}

// Lage von Systemen, Takten und Noten im SVG (für Klicks, Einfügemarke, Markierungen)
function klGeometry(sc, pi, tune, r, svg, lines) {
  const g = { pi, svg, lines: [] };
  const find = c => r.map.find(x => c.startChar <= x.c0 && c.endChar > x.c0) || null;
  const bb = el => { try { const b = el.getBBox(); return b.width || b.height ? b : null; } catch (e) { return null; } };
  // abcjs zählt Untertitel als Zeilen mit: tatsächliche Zeilennummern der Systeme aus dem Bild
  const nums = Array.from(new Set(Array.from(svg.querySelectorAll('.abcjs-staff')).map(n => +(/abcjs-l(\d+)/.exec(n.getAttribute('class')) || [0, -1])[1]))).sort((a, b) => a - b);
  (tune.lines || []).filter(l => l.staff).forEach((ln, li) => {
    if (!lines[li]) return;
    const L = { li, num: nums[li], wrap: svg.querySelector('.abcjs-staff-wrapper.abcjs-l' + nums[li]), a: lines[li][0], b: lines[li][1], t0: lines[li][2], t1: lines[li][3], staffs: [], bars: [], evs: [], x0: 0, x1: 0 };
    let vo = 0;
    ln.staff.forEach((sf, si) => {
      const stEl = svg.querySelectorAll('.abcjs-staff.abcjs-l' + nums[li])[si]; const sb = stEl && bb(stEl);
      if (sb) { L.staffs[si] = { top: sb.y + 0.5, bot: sb.y + sb.height - 0.5, x: sb.x, w: sb.width }; L.x1 = Math.max(L.x1, sb.x + sb.width); }
      sf.voices.forEach((vc, k) => {
        const v = vo++; let bars = [];
        vc.forEach(el => {
          if (el.el_type === 'bar' && el.abselem) { if (v === 0) bars.push(el); return; }
          if (el.el_type !== 'note') return;
          const mp = find(el); const set = (el.abselem && el.abselem.elemset) || [];
          const heads = []; set.forEach(n => { if (!n.querySelectorAll) return; if (n.matches && n.matches('.abcjs-notehead')) heads.push(n); n.querySelectorAll('.abcjs-notehead').forEach(h => heads.push(h)); });
          const hb = heads.map(bb).filter(Boolean);
          if (!L.fx || (el.abselem && el.abselem.x < L.fx)) L.fx = el.abselem ? el.abselem.x : L.fx;
          if (!mp) return;
          const whole = hb.length ? null : set.map(bb).filter(Boolean)[0];
          const x = hb.length ? Math.min(...hb.map(b => b.x)) : whole ? whole.x : el.abselem ? el.abselem.x : 0;
          const x2 = hb.length ? Math.max(...hb.map(b => b.x + b.width)) : whole ? whole.x + whole.width : x + 8;
          L.evs.push({ m: mp.m, v: mp.v, i: mp.i, x, x2, cx: (x + x2) / 2, heads: hb, box: whole, els: set, el });
        });
        if (v === 0) { bars = bars.filter(b => !L.fx || b.abselem.x > L.fx - 1); bars.forEach((b, n) => L.bars.push({ m: L.a + n, x: b.abselem.x })); }
      });
    });
    L.x0 = Math.max(0, (L.fx || 60) - 12);
    g.lines.push(L);
  });
  return g;
}
// Feinheiten, die abcjs anders setzt: Pausen zweistimmiger Systeme rücken sonst weit weg (bis in den Text), Atemzeichen stehen über statt nach der Note
function klTidy(sc, g) {
  const strich = new Set();
  const p = sc.parts[g.pi], move = (n, dx, dy) => n.setAttribute('transform', 'translate(' + dx.toFixed(2) + ',' + dy.toFixed(2) + ')');
  g.lines.forEach(L => L.evs.forEach(e => {
    const ev = p.ms[e.m] && p.ms[e.m].v[e.v][e.i], st = sc.voices[e.v].st, S = L.staffs[st]; if (!ev || !S) return;
    const sp = (S.bot - S.top) / 4, mid = (S.top + S.bot) / 2, mates = sc.voices.map((_, i) => i).filter(i => i !== e.v && sc.voices[i].st === st);
    if (e.box && ev.r && !ev.hid && mates.length) {
      const seq = p.ms[e.m].v[e.v], t0 = klSum(seq.slice(0, e.i)), t1 = t0 + klLen(ev), up = mates.every(i => i > e.v); let heads = [], twin = false, any = false;
      mates.forEach(i => { let t = 0; p.ms[e.m].v[i].forEach((x, k) => { const a = t, b = t += klLen(x); if (b <= t0 + 0.01 || a >= t1 - 0.01) return; if (x.r) { if (!x.hid && Math.abs(a - t0) < 0.01 && Math.abs(b - t1) < 0.01) twin = true; return; } any = true; const q = L.evs.find(y => y.v === i && y.m === e.m && y.i === k); if (q) heads = heads.concat(q.heads); }); });
      const h = e.box.height, c = ev.d <= 1 ? S.top + sp + h / 2 : ev.d === 2 ? mid - h / 2 : mid; let y = c;
      if (any && !twin) {
        y = c + (up ? -sp : sp);
        for (let n = 0; n < 8 && heads.some(b => up ? y + h / 2 > b.y - 1 : y - h / 2 < b.y + b.height + 1); n++) y += up ? -sp : sp;
      }
      const dy = y - (e.box.y + h / 2); e.els.forEach(n => { if (/abcjs-rest/.test(n.getAttribute('class') || '')) Array.from(n.children).forEach(k => { if (/^(rests|dots)/.test(k.getAttribute('data-name') || '')) move(k, 0, dy); }); });
      e.box = { x: e.box.x, y: e.box.y + dy, width: e.box.width, height: h };
    }
    if (ev.br && ev.br !== 9) {
      const nx = L.evs.filter(y => y.v === e.v && y.x > e.x2).sort((a, b) => a.x - b.x)[0], bar = L.bars.find(b => b.x > e.x2), right = Math.min(nx ? nx.x - 7 : 1e9, bar ? bar.x - 5 : L.x1 - 5);
      if (ev.br === 2 || ev.br === 3) {   // Divisio: einmal je System, vor der nächsten Note
        const x = Math.min(right - 3, Math.max(e.x2 + 6, right - 3)), k = st + '|' + Math.round(x / 4); if (strich.has(k)) return; strich.add(k);
        const n = document.createElementNS('http://www.w3.org/2000/svg', 'line'), y1 = ev.br === 2 ? S.top - sp * 0.6 : S.top + sp, y2 = ev.br === 2 ? S.top + sp * 0.6 : S.top + 3 * sp;
        Object.entries({ x1: x, x2: x, y1, y2, stroke: 'currentColor', 'stroke-width': 1.7, class: 'kl-dv abcjs-l' + L.num }).forEach(([a, b]) => n.setAttribute(a, b)); (L.wrap || g.svg).appendChild(n); return;
      }
      e.els.forEach(n => { if (!n.querySelectorAll) return; n.querySelectorAll('path[data-name=","]').forEach(k => { try { const b = k.getBBox(); move(k, Math.max(0, right - b.x - b.width), S.top - 3 - b.y - b.height); } catch (x) {} }); });
    }
  }));
}
const klLineBottom = (sc, st) => KL_CLEF_BOTTOM[(sc.voices.find(v => v.st === st) || sc.voices[0]).clef];
// y im SVG → Stufe und umgekehrt
function klYToStep(sc, st, S, y) { return klLineBottom(sc, st) + Math.round((S.bot - y) / ((S.bot - S.top) / 8)); }
function klStepToY(sc, st, S, s) { return S.bot - (s - klLineBottom(sc, st)) * ((S.bot - S.top) / 8); }
