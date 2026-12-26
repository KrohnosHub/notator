// ── Klangerzeugung (Build 511, Meldung Matthias: Bassnoten fehlen) ──────────
// Ersetzt den Synthesizer von abcjs. Dessen Klangdateien sind nur 3.16 s lang; ein länger gehaltener Ton (Bass, Tenor, Alt über mehrere
// Melodienoten) verstummte danach. Hier wird der gehaltene Teil jeder Datei nahtlos wiederholt, solange der Ton dauert. Töne werden laufend
// eingeplant statt vorab in einen Puffer gerechnet (bei 14 Strophen wären das mehrere hundert MB). Die Markierung folgt derselben Uhr.
const NT_SF_URL = 'https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/';
const NT_SF_NAMES = { 0: 'acoustic_grand_piano', 19: 'church_organ', 20: 'reed_organ', 52: 'choir_aahs', 73: 'flute', 74: 'recorder' };
const NT_SF_TON = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
// «Orgel – sanft»: Die Aufnahme zu F2, Fis2, G2 fällt nach knapp einer Sekunde um 14 dB ab (der Bass verschwand) – dafür das As2 tiefer stimmen
const NT_SANFT_ERSATZ = { 41: 44, 42: 44, 43: 44 };
const _ntKlang = new Map();   // Adresse → Promise {buf, ls, le}

// Schleife im gehaltenen Teil: Ende dort, wo die Schwingung am besten zum Schleifenanfang passt; davor weich überblenden
function ntLoopPrep(buf, angleichen) {
  const sr = buf.sampleRate, n = buf.length, a = buf.getChannelData(0), out = { buf, ls: 0, le: 0 };
  const w = Math.round(0.05 * sr), rms = []; for (let i = 0; i + w <= n; i += w) { let s = 0; for (let k = 0; k < w; k += 3) s += a[i + k] * a[i + k]; rms.push(Math.sqrt(s / (w / 3))); }
  const mitte = rms.slice(Math.floor(rms.length * 0.3), Math.floor(rms.length * 0.7)).sort((x, y) => x - y)[Math.floor(rms.length * 0.2)] || 0;
  let q = rms.length - 1; while (q > 0 && rms[q] < mitte * 0.6) q--;   // Stille bzw. Ausklang am Schluss weglassen
  const ende = Math.min(n, q * w), X = Math.round(0.12 * sr), W = Math.round(0.08 * sr), ls = Math.round(ende * 0.4), von = Math.max(ls + X + W, ende - Math.round(0.35 * sr));
  // Töne der Aufnahme sind verschieden laut (tiefster Bass 8 dB leiser): grösstenteils angleichen
  if (angleichen && mitte) out.laut = Math.max(0.6, Math.min(2.2, Math.pow(0.16 / mitte, 0.7)));
  if (!mitte || ende - von < 200 || ls < X + W) return out;   // zu kurz: ohne Schleife
  const passt = (le, st) => { let xy = 0, xx = 0, yy = 0; for (let k = 1; k <= W; k += st) { const x = a[ls - k], y = a[le - k]; xy += x * y; xx += x * x; yy += y * y; } return xy / (Math.sqrt(xx * yy) || 1); };
  let le = ende, r = -2; for (let i = von; i <= ende; i += 4) { const c = passt(i, 5); if (c > r) { r = c; le = i; } }
  const g0 = le; r = -2; for (let i = Math.max(von, g0 - 5); i <= Math.min(ende, g0 + 5); i++) { const c = passt(i, 1); if (c > r) { r = c; le = i; } }
  const rr = Math.max(0, Math.min(1, r));
  for (let ch = 0; ch < buf.numberOfChannels; ch++) { const d = buf.getChannelData(ch), vor = d.slice(ls - X, ls); for (let k = 0; k < X; k++) { const f = (k + 1) / X, e = 1 - f; d[le - X + k] = (d[le - X + k] * e + vor[k] * f) / Math.sqrt(e * e + f * f + 2 * e * f * rr); } }
  out.ls = ls / sr; out.le = le / sr; return out;
}
function ntKlangLaden(ac, url, program, midi) {
  if (program === 74 && NT_SANFT_ERSATZ[midi]) { const m = NT_SANFT_ERSATZ[midi]; return ntKlangLaden(ac, url, program, m).then(k => Object.assign({}, k, { um: midi - m })); }
  const adr = url + NT_SF_NAMES[program] + '-mp3/' + NT_SF_TON[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1) + '.mp3';
  if (!_ntKlang.has(adr)) {
    const hol = () => fetch(adr).then(r => { if (!r.ok) throw new Error('Klang nicht geladen (' + r.status + ')'); return r.arrayBuffer(); });
    const p = hol().catch(() => new Promise(r => setTimeout(r, 400)).then(hol))   // einmal wiederholen
      .then(b => new Promise((ja, nein) => { const m = ac.decodeAudioData(b, ja, nein); if (m && m.catch) m.catch(nein); }))
      .then(buf => program === 0 ? { buf, ls: 0, le: 0 } : ntLoopPrep(buf, program === 74));   // Klavier klingt von selbst aus
    p.catch(() => _ntKlang.delete(adr));   // beim nächsten Abspielen neu versuchen
    _ntKlang.set(adr, p);
  }
  return _ntKlang.get(adr);
}
// Einen Ton einplanen. n: {t, d, pitch, v, cents}; ab: Stelle innerhalb des Tons (beim Fortsetzen)
function ntTonStart(ac, ziel, k, n, wann, ab, fade) {
  const s = ac.createBufferSource(), g = ac.createGain(), v = n.v * (k.laut || 1), ende = wann + Math.max(0.005, n.d - ab);
  s.buffer = k.buf; s.playbackRate.value = Math.pow(2, ((k.um || 0) * 100 + (n.cents || 0)) / 1200);
  if (k.le) { s.loop = true; s.loopStart = k.ls; s.loopEnd = k.le; }
  if (ab > 0) { g.gain.setValueAtTime(0, wann); g.gain.linearRampToValueAtTime(v, wann + 0.02); } else g.gain.setValueAtTime(v, wann);
  g.gain.setValueAtTime(v, Math.max(ende, wann + 0.021)); g.gain.linearRampToValueAtTime(0, Math.max(ende, wann + 0.021) + fade);
  s.connect(g); g.connect(ziel);
  s.start(wann, k.le && ab > k.le ? k.ls + (ab - k.ls) % (k.le - k.ls) : ab); s.stop(ende + fade + 0.05);
  return s;
}
// o: {ac, notes: [{t, d, pitch, v, cents}] in Sekunden, program, url, fade, total, events: [{t, fn}], onEnded}
function ntSynthMake(o) {
  const ac = o.ac, notes = o.notes.slice().sort((a, b) => a.t - b.t), ev = (o.events || []).slice().sort((a, b) => a.t - b.t), klang = {}, aktiv = new Set();
  let aus = null, base = 0, pos = 0, ni = 0, ei = 0, uhr = 0, raf = 0, laeuft = false;
  const jetzt = () => laeuft ? ac.currentTime - base : pos;
  const nachschub = () => {
    if (!laeuft) return; const p = jetzt();
    for (; ni < notes.length && notes[ni].t < p + 3; ni++) {
      const n = notes[ni], k = klang[n.pitch]; if (!k || n.t + n.d <= p) continue;
      const wann = Math.max(ac.currentTime, base + n.t), s = ntTonStart(ac, aus, k, n, wann, Math.max(0, wann - base - n.t), o.fade); aktiv.add(s); s.onended = () => aktiv.delete(s);
    }
    if (p > o.total + o.fade) { halt(); pos = 0; if (o.onEnded) o.onEnded(); }
  };
  const mitlesen = () => {
    if (!laeuft) return; const p = jetzt() - (ac.outputLatency || 0); let f = null;
    while (ei < ev.length && ev[ei].t <= p + 0.005) f = ev[ei++];
    if (f) f.fn(); raf = requestAnimationFrame(mitlesen);
  };
  const halt = () => {
    if (!laeuft) return; pos = Math.max(0, jetzt()); laeuft = false; clearInterval(uhr); cancelAnimationFrame(raf);
    const a = aus, l = [...aktiv]; aktiv.clear(); try { a.gain.setValueAtTime(1, ac.currentTime); a.gain.linearRampToValueAtTime(0, ac.currentTime + 0.04); } catch (e) {}
    l.forEach(s => { try { s.stop(ac.currentTime + 0.05); } catch (e) {} }); setTimeout(() => { try { a.disconnect(); } catch (e) {} }, 200);
  };
  const los = ab => {
    pos = ab; aus = ac.createGain(); aus.connect(ac.destination); base = ac.currentTime + 0.12 - ab; laeuft = true;
    ni = 0; ei = 0; while (ei < ev.length && ev[ei].t < ab - 0.01) ei++;
    if (ei > 0 && !(ei < ev.length && ev[ei].t <= ab + 0.01)) ei--;   // mitten in einem Ton: dessen Markierung gleich zeigen
    nachschub(); uhr = setInterval(nachschub, 250); mitlesen();
  };
  return {
    fehlend: 0,
    laden() {
      const p = [...new Set(notes.map(n => n.pitch))], self = this;
      return Promise.all(p.map(m => ntKlangLaden(ac, o.url, o.program, m).then(k => { klang[m] = k; }, e => e))).then(r => {
        const da = Object.keys(klang).map(Number), f = r.find(x => x); if (!da.length && f) throw f;
        p.filter(m => !klang[m]).forEach(m => { const n = da.slice().sort((a, b) => Math.abs(a - m) - Math.abs(b - m))[0]; klang[m] = Object.assign({}, klang[n], { um: m - n }); self.fehlend++; });   // Datei fehlt: Nachbarton umstimmen statt Stille
      });
    },
    start(ab) { if (!laeuft) los(ab || 0); },
    pause() { halt(); },
    resume() { if (!laeuft) los(pos); },
    stop() { halt(); pos = 0; },
    zeit: jetzt,
  };
}
