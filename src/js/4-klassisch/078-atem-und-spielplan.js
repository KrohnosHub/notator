// ── Klassisch 7b: Atemzeichen, Divisio und Spielplan der Wiedergabe ──
// Zeichen nach einer Note (e.br): 1 = Atemzeichen ’, 2 = kleine Divisio (kurzer Strich an der obersten Linie), 3 = grosse Divisio (halber Strich), 9 = hier keine Pause.
// Ohne Zeichen macht die Wiedergabe an jedem Satzzeichen von selbst eine Pause, auch mitten im Text eines Rezitationstons.
// Alle Pausen sind gleich lang: sc.pa Viertel (Regler «Atempause», Vorgabe 1, Entscheid Matthias 27.12.2026; vorher 2). In Stücken mit Taktart bleibt der Takt erhalten; dort gelten
// die Gewichte (Satzende 1, «: ;» ¾, Komma ½) und der Regler verändert sie im Verhältnis zur Vorgabe.
const KL_ATEM = { 1: ['’', 'Atemzeichen'], 2: ['╵', 'Kleine Divisio'], 3: ['❘', 'Grosse Divisio'], 9: ['⌀', 'Keine Pause hier'] };
const KL_SATZ = /[.!?…]["»”’)\]]*$/, KL_MITTE = /[:;]["»”’)\]]*$/, KL_KOMMA = /(?:,|[–—])["»”’)\]]*$/;
// Gewicht der Pause nach einem Text (0 = keine)
const klTextPause = s => { s = String(s || '').replace(/(\s+[*†])+$/, '').trim(); return !s || /^\d+\.$/.test(s) ? 0 : KL_SATZ.test(s) ? 1 : KL_MITTE.test(s) ? 0.75 : KL_KOMMA.test(s) ? 0.5 : 0; };
// Silben zählen: deutsch nach Vokalgruppen, sonst mit der lateinischen Trennung des Psalmton-Assistenten
const KL_DEUTSCH = /[äöüß]|\b(der|die|das|den|dem|des|und|ist|ein|eine|einen|uns|unser|nicht|von|zu|mit|heute|sei|wir|ihr|auf|aus|im|am)\b|\w(sch|ck|tz)|ung\b/i;
function klSilbenZahl(text, deutsch) {
  let n = 0; String(text || '').split(/[\s-]+/).forEach(w => {
    w = w.replace(/[^\p{L}]/gu, ''); if (!w) return; const l = w.toLowerCase();
    if (!deutsch) { let k = 1; try { k = ntPtSyllabify(l).length; } catch (e) {} n += Math.max(1, k); return; }
    const g = l.replace(/qu/g, 'k').replace(/äu|eu|au|ei|ai|ey|ay|ie|aa|ee|oo/g, 'a').match(/[aeiouyäöüàâéèêëïóô]/g); n += g ? g.length : 1;
  });
  return n;
}
const klDeutsch = sc => KL_DEUTSCH.test(sc.parts.map(p => p.ms.map(m => m.v.map(v => v.map(e => (e.ly || []).join(' ')).join(' ')).join(' ')).join(' ')).join(' '));
const KL_RZ = 100, KL_PA = 1, klRz = sc => sc.rz || KL_RZ, klPa = sc => sc.pa != null ? sc.pa : KL_PA;   // Silbe im Rezitationston in % eines Viertels; Atempause in Vierteln

// Reihenfolge der Takte mit Wiederholungen
function klTaktfolge(p) {
  const o = []; let ab = 0, zweites = false;
  for (let m = 0; m < p.ms.length && o.length < 4000; m++) {
    if (p.ms[m].rs && !zweites) ab = m; o.push(m);
    if (p.ms[m].bar === ':|') { if (!zweites) { zweites = true; m = ab - 1; } else { zweites = false; ab = m + 1; } }
  }
  return o;
}
// Abspielfassung eines Abschnitts: { abc, map: [{ c0, c1, m, v, i }] }. Keine Taktstriche, alle Vorzeichen ausgeschrieben; Dauern in Einheiten (48 = Viertel).
function klSpielplan(sc, pi) {
  const p = sc.parts[pi], nv = sc.voices.length, Q = KL_Q, de = klDeutsch(sc), silbe = klRz(sc) / 100 * Q, pa = klPa(sc), dauer = w => !w ? 0 : (p.mt ? w * pa / KL_PA : pa) * Q, map = [], lastM = p.ms.length - 1;
  // Zu welcher Silbe gehört eine Note, und endet die Silbe dort? (Bögen: eine Silbe auf mehreren Noten)
  const S = sc.voices.map((_, v) => { const o = {}, l = klSung(p, v); let t = ''; l.forEach((x, k) => { if (!x.cont) t = (x.e.ly || []).find(Boolean) || ''; o[x.m + '|' + x.i] = { t, erste: !x.cont, ende: !(l[k + 1] && l[k + 1].cont) }; }); return o; });
  const out = Array.from({ length: nv }, () => []);      // je Stimme: { l: Länge, p: Töne | null, m, i, tie }
  klTaktfolge(p).forEach(m => {
    const ms = p.ms[m], cap = klCap(p, m), T = ms.v.map(v => { let t = 0; return v.map(e => { const a = t; t += klLen(e); return [a, t]; }); }), sums = ms.v.map(klSum);
    const want = Math.max(cap && sums.every(x => x <= cap) && (klEmptyM(ms) || m < lastM) ? cap : 0, ...sums) || klMeter(p) || Q * 4;
    const B = Array.from(new Set([0, want].concat(...T.map(l => [].concat(...l))).map(x => Math.round(x * 100) / 100))).sort((a, b) => a - b), at = x => B.findIndex(b => Math.abs(b - x) < 0.02);
    const L = B.slice(1).map((b, k) => b - B[k]), teile = L.map(() => null), P = B.map(() => 0), kurz = {};
    ms.v.forEach((evs, v) => evs.forEach((e, i) => {
      const s = S[v][m + '|' + i]; if (e.r || !s || !s.t || !s.erste) return; const q = klSylParts(s.t), k = at(T[v][i][0]); if (at(T[v][i][1]) !== k + 1) return;
      const n = klSilbenZahl(q.main, de); if (!q.rec && !(e.d <= 1 && n > 1 && !p.mt)) return;
      // Rezitationston: so lang, wie die Silben brauchen; an Satzzeichen im Text wird abgesetzt
      const st = q.main.split(/(?<=[,;:.!?…–—]["»”’)]*)\s+/).map((x, j, l) => ({ l: Math.max(Q / 2, klSilbenZahl(x, de) * silbe), z: j < l.length - 1 ? dauer(klTextPause(x)) : 0 })), g = st.reduce((a, x) => a + x.l + x.z, 0);
      if (g < Q) st[st.length - 1].l += Q - g; if (!teile[k] || g > teile[k].g) teile[k] = { st, g: Math.max(Q, g) };
    }));
    const nie = new Set();
    ms.v.forEach((evs, v) => evs.forEach((e, i) => {
      const b = at(T[v][i][1]), s = S[v][m + '|' + i]; if (e.br === 9) nie.add(b); if (e.tie || e.sl || (evs[i + 1] && evs[i + 1].r)) return;
      const hand = e.br === 3 ? 1 : e.br === 1 || e.br === 2 ? 0.5 : 0, auto = e.br === 9 || e.r || !s || !s.ende ? 0 : klTextPause(s.t), w = Math.max(hand, auto); if (!w || !pa) return;
      const frei = ms.v.every((_, w) => !T[w].some(([a, c]) => a < B[b] - 0.02 && c > B[b] + 0.02));
      if (frei && (hand || !p.mt)) P[b] = Math.max(P[b], dauer(w));
      else kurz[v + '|' + i] = Math.min(w * pa / KL_PA * Q * 0.5, klLen(e) * 0.35);   // mit Taktart oder über weiterklingenden Stimmen: von der Note abziehen, der Takt bleibt
    }));
    nie.forEach(b => { P[b] = 0; }); const lang = k => teile[k] ? teile[k].g : L[k];
    ms.v.forEach((evs, v) => {
      let k = 0; const o = out[v], still = l => { if (l > 0.5) o.push({ l, p: null }); };
      evs.forEach((e, i) => {
        const a = at(T[v][i][0]), b = at(T[v][i][1]), N = l => o.push({ l, p: e.r ? null : e.p, m, i, tie: e.tie });
        if (b === a + 1 && teile[a]) teile[a].st.forEach((x, j, l) => { N(x.l); if (j < l.length - 1) o[o.length - 1].tie = 0; still(x.z); });
        else { let l = 0; for (let q = a; q < b; q++) l += lang(q) + (q > a ? P[q] : 0); const w = nie.has(b) ? 0 : kurz[v + '|' + i] || 0; N(l - w); still(w); }
        still(P[b]); k = b;
      });
      for (; k < L.length; k++) { still(lang(k)); if (k + 1 < P.length) still(P[k + 1]); }
    });
  });
  let abc = 'X:1\nM:none\nL:1/4\n' + (nv > 1 ? '%%score ' + sc.voices.map((_, i) => 'v' + i).join(' ') + '\n' : '') + sc.voices.map((v, i) => 'V:v' + i + ' clef=treble\n').join('') + 'K:C\n';
  out.forEach((l, v) => {
    abc += nv > 1 ? '[V:v' + v + '] ' : '';
    l.forEach((x, k) => {
      const u = Math.max(3, Math.round(x.l / 3) * 3), c0 = abc.length, nx = l[k + 1];
      if (!x.p) { abc += 'z' + klAbcFrac(u) + ' '; return; }
      const t = x.p.map(q => klAbcPitch(q.s, q.a, true)); abc += (t.length > 1 ? '[' + t.join('') + ']' : t[0]) + klAbcFrac(u); map.push({ c0, c1: abc.length, m: x.m, v, i: x.i });
      if (x.tie && nx && nx.p) abc += '-'; abc += ' ';
    });
    abc = abc.trimEnd() + ' |]\n';
  });
  return { abc, map };
}

// ── Zeichen setzen ──
// für alle Stimmen, deren Note im selben Augenblick endet: geatmet wird gemeinsam
function klAtem(val) {
  const l = klTargets(), x = l[l.length - 1]; if (!x) { klGst('Zuerst die Note anklicken, nach der die Pause kommt.'); return; }
  const s = kl.sel || kl.last, ms = kl.sc.parts[s.p].ms[x.m], ende = klSum(ms.v[s.v].slice(0, x.i + 1)), weg = !val || x.e.br === val;
  klPush(); ms.v.forEach(evs => { let t = 0; evs.forEach(e => { t += klLen(e); if (Math.abs(t - ende) < 0.02) { if (weg) delete e.br; else e.br = val; } }); });
  klChanged(); klPopRefresh(); klToolbar(); klGst(weg ? 'Zeichen entfernt' + (klPa(kl.sc) ? ' – bei der Wiedergabe gelten wieder die Satzzeichen.' : '.') : KL_ATEM[val][1] + ' gesetzt.');
}
function klAtemMenu(btn) {
  const l = klTargets(), e = l.length ? l[l.length - 1].e : {}, z = (n, h) => [(e.br === n ? '✓ ' : '') + KL_ATEM[n][0] + '  ' + KL_ATEM[n][1], h, () => klAtem(n)];
  klMenu(btn, 'kl-a-menu', [z(1, 'Atempause nach dieser Note; Dauer unter «Stimmen, Tempo»'), z(2, 'Kurzer Strich an der obersten Linie, Atempause'), z(3, 'Halber Strich, Atempause'), z(9, 'Satzzeichen hier bei der Wiedergabe übergehen'), ['Automatisch (nach Satzzeichen)', 'Zeichen nach dieser Note entfernen', () => klAtem(0)], null,
    ['Divisio nach allen Satzzeichen setzen', 'Satzende: grosse Divisio, Komma, Strichpunkt und Doppelpunkt: kleine Divisio. Vorhandene Zeichen bleiben.', klAtemAlle], ['Alle Atem- und Divisio-Zeichen entfernen', '', klAtemWeg]]);
}
function klAtemAlle() {
  let n = 0; klPush();
  kl.sc.parts.forEach(p => kl.sc.voices.forEach((_, v) => { const l = klSung(p, v); let t = ''; l.forEach((x, k) => {
    if (!x.cont) t = (x.e.ly || []).find(Boolean) || ''; const nx = l[k + 1]; if (!nx || nx.cont) return; const z = klTextPause(t), ms = p.ms[x.m], evs = ms.v[v]; if (!z || (x.i === evs.length - 1 && ms.bar !== 'inv')) return;   // am Taktende steht schon ein Strich
    const ende = klSum(evs.slice(0, x.i + 1)); ms.v.forEach(w => { let q = 0; w.forEach(e => { q += klLen(e); if (Math.abs(q - ende) < 0.02 && !e.br) { e.br = z >= 1 ? 3 : 2; n++; } }); });
  }); }));
  if (!n) { klUndo(); klGst('Keine Satzzeichen ohne Zeichen gefunden.'); return; } klChanged(); klGst('Divisio nach Satzzeichen gesetzt (↩ = rückgängig).');
}
function klAtemWeg() { klPush(); kl.sc.parts.forEach(p => p.ms.forEach(m => m.v.forEach(v => v.forEach(e => { delete e.br; })))); klChanged(); klPopRefresh(); klGst('Zeichen entfernt (↩ = rückgängig).'); }
