#!/usr/bin/env node
// Neumenvergleich (Build 468): welche Neumen zeichnet exsurge je Silbe – Soll gegen Lauf. evaluate.js vergleicht nur den
// Tonverlauf und übersieht, ob getrennte Neumen zusammengezogen werden (Pes + Pes → Torculus resupinus).
//   node tests/pdf-lesen/neumen-vergleich.js SERIE FALL [FALL …]   (TOP=N: Anzahl der häufigsten Abweichungen)
// Vergleicht die von exsurge gezeichneten Neumen je Silbe: Soll (expected.json) gegen Lauf (runs/SERIE/FALL/run-01.json)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [series, ...cases] = process.argv.slice(2); const R = __dirname;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.route(/^https?:\/\//, r => r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../../index.html')); await p.waitForTimeout(1500);
  const tot = {all: 0, ok: 0, conf: {}, merge: 0, split: 0}; const per = [];
  for (const c of cases) {
    const e = JSON.parse(fs.readFileSync(path.join(R, 'cases', c, 'expected.json'), 'utf8'));
    const f = path.join(R, 'runs', series, c, 'run-01.json'); if (!fs.existsSync(f)) { console.log(c, 'kein Lauf'); continue; }
    const a = JSON.parse(fs.readFileSync(f, 'utf8'));
    const es = [], as = [];
    e.pieces.forEach(pc => pc.systems.forEach(s => es.push([pc.clef || 'c4', s])));
    a.pieces.forEach(pc => pc.systems.forEach(s => as.push([pc.clef || 'c4', s])));
    const r = await p.evaluate(([es, as]) => {
      const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').replace(/j/g, 'i').replace(/ae/g, 'e');
      const syl = ([clef, line]) => {
        const out = [];
        try {
          const ctxt = new exsurge.ChantContext();
          const body = '(' + clef + ') ' + String(line).replace(/<\/?(?:sp|v|alt)>/g, '');
          const ms = exsurge.Gabc.createMappingsFromSource(ctxt, body);
          ms.forEach(m => (m.notations || []).forEach(n => {
            const cls = n.constructor && n.constructor.name;
            const lt = n.lyrics && n.lyrics[0] ? norm(n.lyrics[0].text) : null;
            const isNeume = n.notes && n.notes.length && !/Clef|Divider|Custos|Accidental|TextOnly/.test(cls);
            if (lt) out.push({t: lt, n: []});
            if (isNeume && out.length) out[out.length - 1].n.push(cls + (n.notes.length > 1 && /^Punctum|Virga$/.test(cls) ? n.notes.length : ''));
          }));
        } catch (err) { out.push({t: '#fehler', n: [String(err).slice(0, 40)]}); }
        return out;
      };
      const res = {all: 0, ok: 0, conf: [], merge: 0, split: 0};
      for (let k = 0; k < Math.min(es.length, as.length); k++) {
        const E = syl(es[k]), A = syl(as[k]); const n = E.length, m = A.length;
        const L = Array.from({length: n + 1}, () => new Array(m + 1).fill(0));
        for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = E[i].t === A[j].t ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
        for (let i = 0, j = 0; i < n && j < m;) {
          if (E[i].t === A[j].t) {
            if (E[i].n.length) {
              res.all++; const se = E[i].n.join('+'), sa = A[j].n.join('+');
              if (se === sa) res.ok++; else { res.conf.push(se + ' → ' + sa); if (A[j].n.length < E[i].n.length) res.merge++; else if (A[j].n.length > E[i].n.length) res.split++; }
            }
            i++; j++;
          } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
        }
      }
      return res;
    }, [es, as]);
    tot.all += r.all; tot.ok += r.ok; tot.merge += r.merge; tot.split += r.split; r.conf.forEach(x => { tot.conf[x] = (tot.conf[x] || 0) + 1; });
    per.push(c + ': ' + r.ok + '/' + r.all + ' (zu wenige Neumen ' + r.merge + ', zu viele ' + r.split + ')');
  }
  console.log(per.join('\n'));
  console.log('GESAMT Neumen je Silbe gleich gezeichnet: ' + tot.ok + '/' + tot.all + ' = ' + (100 * tot.ok / Math.max(1, tot.all)).toFixed(1) + ' %  | zusammengezogen ' + tot.merge + ', zerteilt ' + tot.split);
  const top = Object.entries(tot.conf).sort((x, y) => y[1] - x[1]).slice(0, +(process.env.TOP || 15));
  top.forEach(([k, v]) => console.log('  ' + v + '× ' + k));
  await b.close();
})();
