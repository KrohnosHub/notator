// ── Klassisch: Orgelfassung übernehmen (Build 543, Wunsch Matthias 02.01.2027) ──
// Macht aus dem gezeichneten Orgelsatz (clBuild().models) ein eigenes Stück in moderner Notation, in dem sich jede Stimme frei bearbeiten
// lässt. Choral und Orgelfassung bleiben unverändert; spätere Änderungen dort kommen nicht nach.
// Übernommen werden Noten, Stimmen, Bindebögen, Strophen, Striche, Kopfzeile, Registrierung, Hinweise und von Hand gesetzte Umbrüche.
// Ohne Entsprechung im Modell und deshalb weg: kleine Noten (Liqueszenz) und Episem-Striche; freie Notizen hängen am alten Blatt.
function klAusOrgel(r) {
  const M = r.models, acc = M.some(m => m.accomp), ped = acc && M.some(m => m.pedal), sc = klNewScore(acc ? 'satb' : 's1');
  if (ped) { sc.voices[2].stem = sc.voices[3].stem = 'auto'; sc.voices[3].st = 2; sc.voices[3].n = 'Pedal'; sc.voices[3].k = 'Ped.'; }
  const nv = sc.voices.length, zeichen = t => String(t || '').replace(/\bR\s*\/\.?/g, '℟.').replace(/\bV\s*\/\.?/g, '℣.').replace(/_/g, '').trim(), ton = n => ({ s: n.D, a: n.alt });
  // Dauer in Achteln → Notenwerte, durch Haltebögen verbunden; der letzte trägt «weiter»
  const werte = (dur, p, weiter) => klSplitLen(dur * 24).map((w, i, l) => p ? Object.assign({}, w, { p: p.map(x => Object.assign({}, x)) }, i < l.length - 1 ? { tie: 1 } : weiter) : Object.assign({}, w, { r: 1 }));
  sc.parts = M.map((m, mi) => {
    const part = { t: mi ? m.title : '', key: m.sigFifths, mt: null, pu: 0, ms: [klMeasure(nv)] }, units = [].concat(...m.lines);
    const letzteStr = units.reduce((a, u, i) => u.verses ? i : a, -1), nStr = units.reduce((a, u) => Math.max(a, (u.verses || []).length, (u.vshort || []).length), 0);
    let ms = part.ms[0], vor = [], silbe = null, gem = false;
    const anhang = t => { if (silbe && t) silbe.ly[0] = (silbe.ly[0].replace(/-$/, '') + ' ' + t).trim(); else if (t) vor.push(t); };
    units.forEach((u, ui) => {
      const ann = (u.ann || []).map(zeichen).filter(Boolean).join(' ');
      if (u.kind === 'bar') {
        anhang(ann);
        const S = ms.v[0]; if (!S.length) return;
        if (u.t === 'minima' && !u.final) { S[S.length - 1].br = 1; return; }
        ms.bar = u.final ? '|]' : u.t === 'minor' ? '|' : '||';
        if (units.slice(ui + 1).some(x => x.kind === 'syl')) part.ms.push(ms = klMeasure(nv));
        return;
      }
      if (u.kind !== 'syl') {
        if (u.vtext && silbe) u.verses.forEach((v, k) => { if (v.text) silbe.ly[k + 1] = ((silbe.ly[k + 1] || '').replace(/-$/, '') + ' ' + zeichen(v.text)).trim(); });
        else if (ann) { if (units.slice(ui + 1).some(x => x.kind === 'syl')) vor.push(ann); else anhang(ann); }
        return;
      }
      if (ann) vor.push(ann);
      u.notes.forEach((nt, k) => {
        const ev = werte(nt.dur, [ton(nt.pitch)], k < u.notes.length - 1 ? { sl: 1 } : {}), e = ev[0];
        if (k) e.vb = 1; else {
          e.nb = 1; if (u.hint) e.an = u.hint; if (u.lbWant) e.lb = u.pbWant ? 2 : 1;
          const txt = (x, h) => x ? zeichen(x) + (h ? '-' : '') : '', ly = [[].concat(vor, txt(u.text, u.hyphen)).filter(Boolean).join(' ')].concat((u.verses || u.vshort || []).map(v => v ? txt(v.text, v.hyphen) : '')); vor = [];
          if (ly.some(Boolean)) { e.ly = ly; silbe = e; if (nStr && letzteStr >= 0 && ui > letzteStr && !u.vshort && !gem) { e.ga = 1; gem = true; } }   // gemeinsamer Schluss nach den Strophen («Amen»)
        }
        ms.v[0].push(...ev);
        const sg = nt._seg; if (!acc || !sg || sg.notes[0] !== nt) return;
        const dur = sg.notes.reduce((a, n) => a + n.dur, 0), jetzt = sg.voicing || {}, dann = sg.next && sg.tieNext && sg.next.voicing || {};
        ['A', 'T', 'B'].forEach((v, i) => { const n = jetzt[v], q = dann[v]; ms.v[i + 1].push(...werte(dur, n ? [ton(n)] : null, n && q && q.D === n.D && q.alt === n.alt ? { tie: 1 } : {})); });
      });
    });
    { const l = part.ms.length; if (l > 1 && klEmptyM(part.ms[l - 1])) part.ms.pop(); }
    return part;
  });
  const k = M[0]; sc.title = k.title || ''; sc.le = k.left || ''; sc.comp = k.right || '';
  sc.sub = [k.subtitle, k.reg && 'Registrierung: ' + k.reg].filter(Boolean).join('\n');
  sc.size = Math.round(clScoreWidth()); sc.tempo = Math.round(ntPlayPrefs().tempo / 2);
  const out = klNorm(sc); out.parts.forEach(p => klLbNorm(p)); return out;
}
function klAusOrgelStart() {
  const r = clBuild(); if (!r || !r.models.length) { gregGst('Keine Noten vorhanden – zuerst im Choral ein Stück erfassen oder öffnen.'); return; }
  const los = () => klConfirmDiscard().then(ok => {
    if (!ok) return;
    let sc; try { sc = klAusOrgel(r); } catch (e) { console.error(e); gregGst('Übernahme nicht möglich: ' + e.message); return; }
    const name = ntFileBaseName(), meta = Object.assign({}, gregMeta);
    switchTab('klassisch'); klLoadScore(sc, { meta }); kl.base = null; kl.vorschlag = name + ' – Orgelsatz'; klSetMode('edit'); klAutosaveNow();
    klGst('Orgelfassung übernommen, noch nicht gespeichert. Jede Stimme lässt sich jetzt einzeln ändern; Choral und Orgelfassung bleiben, wie sie sind.');
  });
  if (clState[clMK()]) showModal('Orgelfassung nach «Klassisch»', 'Diese Orgelfassung hat einen von Hand bearbeiteten Quelltext. Übernommen wird die automatisch erzeugte Fassung, ohne die Änderungen im Quelltext.', [{ label: 'Trotzdem übernehmen', fn: () => { closeModal(); los(); } }, { label: 'Abbrechen', fn: closeModal }]);
  else los();
}
