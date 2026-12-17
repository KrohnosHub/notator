// Prüft den Psalmton-Assistenten (src/js/3-orgel-und-mehr/160-psalmton-assistent.js):
// Introitus-/Communio-Töne gegen den Druck (Communio «Dominus dabit», Ps. 84, Build 476) und die Offiziums-Töne gegen einen Fingerabdruck.
// Aufruf: node tests/psalmton.test.js   (nach gewollter Änderung der Offiziums-Töne: --update gibt den neuen Fingerabdruck aus)
const fs = require('fs'), vm = require('vm'), path = require('path'), crypto = require('crypto');
const src = fs.readFileSync(path.join(__dirname, '../src/js/3-orgel-und-mehr/160-psalmton-assistent.js'), 'utf8');
const ctx = { window: {}, ntGpShiftGabc: g => g, ntGpDoIdx: () => 0 }; vm.createContext(ctx);
vm.runInContext(src.replace(/^const /gm, 'var '), ctx);
let bad = 0;
const eq = (name, got, want) => { if (got !== want) { bad++; console.log('FALSCH  ' + name + '\n  ist:  ' + got + '\n  soll: ' + want); } };
const body = g => g.slice(g.indexOf('%%') + 2).trim();
const ps = 'Complacuísti tibi, Dómine, in terra tua, * convertísti captivitátem Jacob.\nVéritas de terra orta est, * et justítia de caelo prospéxit.';
// Soll vom Druck abgelesen (Graduale-Satz der Communio-Verse, Ton 1)
eq('Introitus 1', body(ctx.ntPsalmToneGabc({ kind: 'introit', tone: '1', text: ps })),
  '(c4) Com(f)pla(gh)cu(h)í(h)sti(h) ti(h)bi,(h) Dó(h)mi(h)ne,(h) in(h) ter(hj)ra(h) tu(hg)a,(gh..) *(:) con(gf)ver(gh)tí(h)sti(h) ca(h)pti(h)vi(hjh)tá(g)tem(f) Ja(fff)cob.(d.) (::) (z)\n' +
  'Vé(f)ri(gh)tas(h) de(h) ter(h)ra(h) or(hj)ta(hg) est,(gh..) *(:) et(gf) ju(gh)stí(h)ti(h)a(h) de(h) cae(hjh)lo(g) pro(f)spé(fff)xit.(d.) (::)');
// Ton 6: Intonation der Endung je nach erster Akzentsilbe 1–3 Silben lang ('hj auf dem Akzent, wie jgabc)
const t6 = s => (body(ctx.ntPsalmToneGabc({ kind: 'introit', tone: '6', text: 'Laudáte Dóminum: * ' + s })).split('*(:) ')[1].match(/\([^)]*\)/g) || []).join('');
eq('Introitus 6, Akzent 2. Silbe', t6('in sǽcula sæculórum glóriam tuam.').slice(0, 7), '(h)(hj)');
eq('Introitus 6, Akzent 3. Silbe', t6('et in sǽcula sæculórum glóriam tuam.').slice(0, 11), '(f)(gh)(hj)');
eq('Introitus 6, Akzent 4. Silbe', t6('et exaltáte nomen ejus in ætérnum.').slice(0, 14), '(f)(gh)(h)(hj)');
// Alle Introitus-Töne mit Gloria Patri ohne Fehler, jede Vershälfte mit Intonation
for (const k of Object.keys(ctx.NT_INTROIT_TONES)) {
  try { const g = ctx.ntPsalmToneGabc({ kind: 'introit', tone: k, text: ps, gloria: true }); if (!/Sic\(/.test(g) || /undefined|\(\)/.test(g)) { bad++; console.log('FALSCH  Introitus ' + k + ': ' + g); } }
  catch (e) { bad++; console.log('FEHLER  Introitus ' + k + ': ' + e.message); }
}
// Antiphon nach jedem Vers (Build 477): Anfangswort + Custos nach jedem Vers und nach dem Gloria Patri
const ant = { on: true, text: 'Dóminus.', note: 'f', clef: 'c4' };
const ga = body(ctx.ntPsalmToneGabc({ kind: 'introit', tone: '1', text: ps, gloria: true, ant }));
eq('Antiphon nach jedem Vers (Anzahl)', (ga.match(/\(::\) Dóminus\.\(f\+\)/g) || []).length, 3);
eq('Antiphon im Offiziums-Ton', /\(::\) Dóminus\.\(f\+\)$/.test(body(ctx.ntPsalmToneGabc({ tone: '8.', ending: 'G', text: ps, ant }))), true);
eq('Antiphon aus', /\+\)/.test(body(ctx.ntPsalmToneGabc({ kind: 'introit', tone: '1', text: ps, ant: { ...ant, on: false } }))), false);
// Offiziums-Töne: unverändert (Fingerabdruck über alle Töne, Endungen und Schalter)
const txt = 'Dixit Dóminus Dómino meo: * Sede a dextris meis.\nDonec ponam inimícos tuos † scabéllum pedum tuórum: * virgam virtútis tuæ emíttet Dóminus ex Sion.';
let all = '';
for (const t of Object.keys(ctx.NT_PSALM_TONES)) for (const e of Object.keys(ctx.NT_PSALM_TONES[t].e))
  for (const f of [{}, { everyIntonation: true, solemn: true, gloria: true }]) all += ctx.ntPsalmToneGabc({ tone: t, ending: e, text: txt, ...f }) + '\n';
const fp = crypto.createHash('sha1').update(all).digest('hex').slice(0, 16);
const FP = 'de18bb3c8f21a062';   // Stand Build 476, identisch mit Build 475 (Offiziums-Töne unverändert)
if (process.argv.includes('--update')) console.log('Fingerabdruck Offiziums-Töne: ' + fp);
else eq('Offiziums-Töne (Fingerabdruck)', fp, FP);
console.log(bad ? bad + ' Fehler' : 'Alles ok.');
process.exitCode = bad ? 1 : 0;
