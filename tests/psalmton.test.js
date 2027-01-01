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
  'Vé(f)ri(gh)tas(h) de(h) ter(hj)ra(h) or(h)ta(hg) est,(gh..) *(:) et(gf) ju(gh)stí(h)ti(h)a(h) de(h) cae(hjh)lo(g) pro(f)spé(fff)xit.(d.) (::)');
// Graduale «Ton plus orné» (Build 527): Töne je Silbe vom Druck abgelesen (Desclée 689, 1955; Seiten 12, 14, 22, 85, 87, 94, 138, 167, 223, 226, 228, 245–247, 273).
// Nur Tonbuchstaben: ohne Mora, Iktus und Episem; «|» = Mitte.
const R = (n, x) => Array(n).fill(x).join(' ');
const GRAD = [
  ['1', 'Dúlcis et réctus Dóminus, * própter hoc légem dábit delinquéntibus in vía.', 'f gh hg ixgi h h hg gh | ' + R(11, 'h') + ' g f gh gf'],
  ['1', 'Díriget mansuétos in judício, * docébit mítes vías súas.', 'f gh h h h h hg ixgi h h hg gh | h h h h h g f gh gf'],
  ['2', 'Técum princípium in díe virtútis túae: † in splendóribus sanctórum, * ex útero ánte lucíferum génui te.', 'e fe eh ' + R(11, 'h') + ' , h h h hg hi i hi h | ' + R(11, 'h') + ' g e f'],
  ['2', 'Díxit Dóminus Dómino méo: † Séde a déxtris méis: * dónec pónam inimícos túos, scabéllum pédum tuórum.', 'e fe eh h h h h h h h , h h hg hi i hi h | ' + R(15, 'h') + ' g e f'],
  ['3', 'Hic est qui vénit per áquam et sánguinem, Jésus Chrístus: * non in áqua sólum, sed in áqua et sánguine.', 'e fg ' + R(10, 'g') + ' gi h gf fh | g g g g g g g g h f f h h gf'],
  ['3', 'Tres sunt, qui testimónium dant in caélo: † Páter, Vérbum, et Spíritus Sánctus: * et hi tres únum sunt.', 'e fg ' + R(9, 'g') + ' f , g g g g g gi h h gf fh | g h f h h gf'],
  ['3', 'Et tres sunt, qui testimónium dant in térra: † Spíritus, áqua et sánguis: * et hi tres únum sunt.', 'e fg ' + R(10, 'g') + ' f , g g g gi h h gf fh | g h f h h gf'],
  ['5', 'Vidérunt ómnes fínes térrae † salutáre Déi nóstri: * jubiláte Déo, ómnis térra.', 'e fe eh h h h h h h , h h h hg hi i hi h | h h h h h h i g h f'],
  ['5', 'Nótum fécit Dóminus salutáre súum: * ánte conspéctum géntium revelávit justítiam súam.', 'e fe eh h h h h h hg hi i hi h | ' + R(13, 'h') + ' i g g h f'],
  ['5', 'Ómnes de Sába vénient, † áurum et thus deferéntes, * et láudem Dómino annuntiántes.', 'e fe eh h h h h h , h h h hg hi i hi h | h h h h h h h i g h f'],
  ['5', 'Súrge, et illumináre, Jerúsalem: * quía glória Dómini súper te órta est.', 'e fe eh h h h hg hi i hi h h | h h h h h h h h i g g h f f'],
  ['5', 'Benedíctus es, Dómine, qui intuéris abýssos, * et sédes súper Chérubim.', 'e fe eh h h h h h h h h hg hi i hi h | h h h i g h f f'],
  ['5', 'Benedíctus es, Dómine, in firmaménto caéli, * et laudábilis in saécula.', 'e fe eh h h h h h h h hg hi i hi h | h h h h i g h f f'],
  ['5', 'Lócus íste a Déo fáctus est, † inaestimábile sacraméntum, * irreprehensíbilis est.', 'e fe eh h h h h h h h , h h h h h hg hi i hi h | h h h h i g h f'],
  ['5', 'Déus, cúi ádstat Angelórum chórus, * exáudi préces servórum tuórum.', 'e fe eh h h h h hg hi i hi h | h h h h h h i g g h f'],
  ['5', 'Benedícta es tu, Vírgo María, † a Dómino Déo excélso, * prae ómnibus muliéribus súper térram.', 'e fe eh h h h h h h h h , h h h h hg hi i hi h | h h h h h h h h h i g h f'],
  ['5', 'Tu glória Jerúsalem, † tu laetítia Ísraël, * tu honorificéntia pópuli nóstri.', 'e fe eh h h h h h , h h hg hi i hi h h | h h h h h h h h i g g h f'],
  ['5', 'Priúsquam te formárem in útero, nóvi te: * et ántequam exíres de véntre, sanctificávi te.', 'e fe eh h h h h h hg hi i hi h h | ' + R(11, 'h') + ' i g h f f'],
  ['5', 'Mísit Dóminus mánum súam, † et tétigit os méum: * et díxit míhi.', 'e fe eh h h h h h h , h h hg hi i hi h | h i g h f'],
  ['5', 'Constítues éos príncipes súper ómnem térram: * mémores érunt nóminis túi, Dómine.', 'e fe eh h h h h h h h hg hi i hi h | h h h h h h h h i g h f f'],
  ['5', 'Pro pátribus túis náti sunt tíbi fílii: * proptérea pópuli confitebúntur tíbi.', 'e fe eh h h h h h hg hi i hi h h | ' + R(10, 'h') + ' i g h f'],
  ['5', 'Probásti, Dómine, cor méum, * et visitásti nócte.', 'e fe eh h hg hi i hi h | h h h i g h f'],
  ['5', 'Ígne me examinásti, * et non est invénta in me iníquitas.', 'e fe eh hg hi i hi h | h h h h h h h i g h f f'],
  ['5', 'Dominábitur a mári úsque ad máre: * et a flúmine úsque ad términos órbis terrárum.', 'e fe eh h h h h h hg hi i hi h | ' + R(11, 'h') + ' i g g h f'],
  ['5', 'Et adorábunt éum ómnes réges térrae: * ómnes géntes sérvient éi.', 'e fe eh h h h h h hg hi i hi h | h h h h i g g h f'],
  ['7', 'Óculi ómnium in te spérant, Dómine: * et tu das íllis éscam in témpore opportúno.', 'ehg hi i i i i i i ik j j ji ij | ' + R(11, 'i') + ' j i h gf'],
  ['7', 'Áperis tu mánum túam: * et ímples ómne ánimal benedictióne.', 'ehg hi i i ik j ji ij | ' + R(10, 'i') + ' j i h gf'],
  ['7', 'Áudi, fília, et víde, † et inclína áurem túam: * et concupíscet rex pulchritúdinem túam.', 'ehg hi i i i i i h , i i i i ik j ji ij | i i i i i i i i j i i h gf'],
  ['7', 'Tóta decóra ingréditur fília Régis, * textúrae áureae sunt amíctus éjus.', 'ehg hi i i i i i i i ik j j ji ij | i i i i i i i i j i h gf'],
];
for (const [tone, text, soll] of GRAD) {
  const g = body(ctx.ntPsalmToneGabc({ kind: 'grad', tone, text })).replace(/^\([cf]\d\)/, '').replace('(::)', '');
  eq('Graduale ' + tone + ', «' + text.slice(0, 22) + '…»', (g.match(/\([^)]*\)/g) || []).map(x => x.slice(1, -1).replace(/\./g, '').replace(/^:$/, '|')).join(' '), soll);
}
eq('Graduale: ℣ vor der zweiten Zeile, kein Gloria Patri, keine Antiphon', /\(::\) \(z\)\n<sp>V\/<\/sp>\.\(\) Nó\(/.test(ctx.ntPsalmToneGabc({ kind: 'grad', tone: '5', text: 'Vidérunt ómnes: * térra.\n℣. Nótum fécit: * súam.' })), true);
// Nebenakzente und Zusatzton vor der Doppelnote auch im Offizium (gleicher Druck, einfache Töne 5 und 7)
const nur = o => body(ctx.ntPsalmToneGabc(o)).split('*(:) ')[1].match(/\([^)]*\)/g).join('');
eq('Ton 5: «laudábilis in saécula»', nur({ tone: '5.', ending: '', text: 'Benedíctus es, * et laudábilis in saécula.' }), '(h)(h)(h)(h)(i)(g)(h)(f)(f.)(::)');
eq('Ton 7: «opportúno»', nur({ tone: '7.', ending: 'a', text: 'Óculi ómnium, * in témpore opportúno.' }), '(i)(i)(i)(i)(j)(i)(h)(gf..)(::)');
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
const FP = '8d000917ab8228f0';   // Stand Build 527 (Nebenakzente, Zusatzton vor der Doppelnote); vorher de18bb3c8f21a062 (Build 475)
if (process.argv.includes('--update')) console.log('Fingerabdruck Offiziums-Töne: ' + fp);
else eq('Offiziums-Töne (Fingerabdruck)', fp, FP);
console.log(bad ? bad + ' Fehler' : 'Alles ok.');
process.exitCode = bad ? 1 : 0;
