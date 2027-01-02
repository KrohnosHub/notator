// ── «Üben» mit der Orgelfassung (Build 544, Auftrag Matthias) ──
// Gezeigt und mitgelesen wird weiter der Choral, gespielt der gedruckte Orgelsatz (dasselbe Modell wie im Reiter «Orgel», samt Akkordvorgaben,
// Grundton und Atemzeichen). Gemeinsame Zählung beider Fassungen: Nummer der gedruckten Choralnote (src aus clParseGabc).
const NT_UE_ORGEL_KEY = 'notatorUebenOrgel';
// Angeboten nur, wenn das Stück einen Begleitsatz hat; im Reiter «Orgel» ausgeschaltet = nur Melodie = keine Orgelfassung
function ntUeHatOrgel() {
  if (ntUe.kl || !clState.accomp) return false;
  if (clState.manualAbcAcc) return true;
  try { const r = clBuild(); return !!r && r.models.some(m => m.accomp && m.lines.some(ln => ln.some(u => u.kind === 'syl' && u.notes.some(n => n._seg && n._seg.voicing)))); } catch (e) { console.warn('Orgelfassung:', e); return false; }
}
function ntUeMitOrgel() { let w = null; try { w = localStorage.getItem(NT_UE_ORGEL_KEY); } catch (e) {} return ntUe.orgelWahl != null ? ntUe.orgel && ntUe.orgelWahl : !!ntUe.orgel && w === '1'; }
// Oktavabstand zwischen dem verschobenen Choral (nächste Lage) und der Orgelmelodie: der Anfangston soll in der Lage der Orgel erklingen
function ntUeOrgelLage() { const a = ntChoralErster(false), b = ntChoralErster(true); return a == null || b == null ? 0 : b - a - ntChoralOrgelTon(); }
function ntUeOrgelTunes(from) {
  const r = clBuild({ playRests: true }), gl = clCollectGabc(true); if (!r) return [];
  const hand = clState[clMK()] ? clState[clMK()].split(/(?=^X:)/m).filter(x => /^X:/m.test(x)) : null;   // von Hand bearbeiteter Notentext: wie er dasteht
  let tunes = r.models.map((m, ti) => {
    const it = gl[ti], notes = [].concat(...m.lines.map(ln => [].concat(...ln.filter(u => u.kind === 'syl').map(u => u.notes)))), n0 = clParseGabc(it.gabc).rawNotes;
    const koepfe = k => {
      const nt = notes[k], all = nt ? ntChoralNoteEls(it.si || 0) : []; if (!nt || all.length !== n0) return [];
      const res = []; for (let q = 0; q < nt.srcN; q++) { const i = nt.src + q; if (!all[i]) continue; res.push(all[i]); if (i && /#None$/.test(all[i].getAttribute('xlink:href') || '')) res.push(all[i - 1]); } return res;
    };
    const t = { highlight: true, orgel: true, si: it.si || 0, scroll: 'greg-canvas-wrap', notes };
    if (!hand) { const q = ntPlaySeq(m, it.gabc, null); if (!q) return null; koepfe.folge = q.events.map(e => ({ t: e.t, i: notes[e.k].src })); return Object.assign(t, { seq: q, els: koepfe }); }
    const o = hand[ti] && ABCJS.renderAbc('*', hand[ti]); if (!o || !o[0]) return null;
    const mel = ntPlayMelody(o[0]); if (mel.length !== notes.length) return Object.assign(t, { obj: o[0], els: null });   // Noten geändert: spielen, aber nichts Falsches markieren
    const nr = new Map(mel.map((el, k) => [el.startChar, k])), els = c => nr.has(c) ? koepfe(nr.get(c)) : []; els.folge = mel.map((el, k) => ({ c: el.startChar, i: notes[k].src }));
    return Object.assign(t, { obj: o[0], els });
  }).filter(Boolean);
  if (from && from.list) {   // ab angetippter Note: list[0] = Rest des aktiven Abschnitts, off = Noten davor
    const a = from.list[0], si = a.si || 0; tunes = tunes.filter(t => from.list.some(x => (x.si || 0) === t.si));
    const t = tunes.find(x => x.si === si);
    if (t) {
      const k = t.notes.findIndex(n => n.src + n.srcN > (a.off || 0));
      if (k < 0) tunes = tunes.filter(x => x !== t);
      else if (t.seq) { t.seq.startAb = t.seq.abK(k); t.start = Math.max(0, t.els.folge.findIndex(e => e.t >= t.seq.startAb)); }
      else if (t.els) { t.startChar = t.els.folge[k].c; t.start = k; }
    }
  } else if (ntPlay.sec >= 0 && ntPlaySecCount() > 1) tunes = tunes.filter(t => t.si === ntPlay.sec);
  return tunes;
}
// Umschalten während der Wiedergabe: an derselben Note weiterspielen. Strophen und Wiederholungen: gleich viele Durchgänge bis zum Schluss
function ntUeOrgelSet(an) {
  if (an === ntUeMitOrgel()) return;
  const l = ntPlay.lauf, laeuft = l && l.token === ntPlay.token && ntPlay.state !== 'stop' && ntPlay.source === 'greg';
  ntUe.orgelWahl = an; try { localStorage.setItem(NT_UE_ORGEL_KEY, an ? '1' : '0'); } catch (e) {}
  if (ntPlay.source === 'tone') ntPlayStop();
  if (!laeuft) { if (ntPlay.source === 'greg' && ntPlay.state !== 'stop') { ntPlayStop(); ntPlayToggle('greg'); } return; }
  const alt = l.tunes[l.i], neu = an ? ntUeOrgelTunes() : ntPlayChoralTunes(), i = neu.findIndex(t => t.si === alt.si);
  if (i < 0) { ntPlayStop(); ntUeMeld('Dieser Abschnitt ist in der Orgelfassung ausgeblendet.'); return; }
  const t = neu[i], F = alt.els && alt.els.folge, G = t.els && t.els.folge; let ab = null;
  if (F && G && F[l.j || 0]) {
    const j = l.j || 0, n = F[j].i, rest = F.slice(j).filter(x => x.i === n).length, P = []; G.forEach((x, k) => { if (x.i === n) P.push(k); });
    const k = P.length ? P[Math.max(0, P.length - rest)] : 0; t.start = k; if (t.seq) t.seq.startAb = G[k].t; else t.startChar = G[k].c;
  } else if (ntPlay.synth && l.total) ab = Math.max(0, Math.min(1, ntPlay.synth.zeit() / l.total));
  try { if (ntPlay.synth) ntPlay.synth.stop(); } catch (e) {}
  ntPlay.synth = null; ntPlay.token++; ntPlayRun(neu, i, ntPlay.token, ab);
}
function ntUeOrgelUi() {
  const g = ntUeGruppe(''), mk = (t, title, an) => { const b = ntUeKnopf(t, title, () => { ntUeOrgelSet(an); zeig(); }, 'nt-ue-w'); b.dataset.an = an ? '1' : ''; return b; };
  const zeig = () => { const o = ntUeMitOrgel(); g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(!!b.dataset.an === o))); };
  g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Anhören'); g.id = 'nt-ue-orgel';
  g.append(mk('Nur Choral', 'Einstimmige Melodie anhören', false), mk('Mit Orgel', 'Melodie mit der Begleitung aus der Orgelfassung anhören', true)); zeig(); return g;
}
