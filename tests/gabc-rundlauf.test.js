// GABC-Rundlauf (Build 443): Import → Export → Import → Export muss stabil sein, und bekannte Problemfälle
// dürfen nichts verlieren. Prüft alle Soll-Stücke aus tests/pdf-lesen/cases/*/expected.json (rund 60 echte
// Choralstücke) und eine Liste gezielter Fälle.
//
//   node tests/gabc-rundlauf.test.js
//
// Nur Playwright nötig. Externe Netzzugriffe werden blockiert.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

// [Eingabe, erwartete Ausgabe nach dem Export (ohne Kopf)]
const FAELLE = [
  // Silben ohne Noten mitten im Wort blieben früher nicht beisammen («A() do() ré() mus.()»)
  ['(c4) A()do()ré()mus.() Gló(d)ri(f)a(h)', '(c4) A()do()ré()mus.() Gló(d)ri(f)a(h)'],
  ['(c4) glo()ri(f)a() (::)', '(c4) glo()ri(f)a() (::)'],
  // Silbe an einer reinen Vorzeichen-Gruppe: exsurge verlor das ganze Wort (Notator-Patch in exsurge.js)
  ['(c4) a(f) vé(ix)(i)runt(h.) o(g)', '(c4) a(f) (ix)vé(i)runt(h.) o(g)'],
  ['(c4) a(f) Sán(h_)(ix)cte(g.) o(g)', '(c4) a(f) Sán(h_)(ix)cte(g.) o(g)'],
  // Bivirga/Trivirga/Distropha: exsurge gab der zweiten Note die Tonhöhe «g», der Rohtext verschob Noten auf Nachbarsilben (Build 444)
  ['(c4) le(gvv) a(g) b(hvvv) d(jss) e(fsss.) f(hvv.) g(g)', '(c4) le(gvv) a(g) b(hvvv) d(jss) e(fsss.) f(hvv.) g(g)'],
  // Neumenschrift nach «|» und [alt:…] in der Gruppe sind keine Noten (Build 444)
  ['(c3) VI(d|ta) runt(fh~|pe~) Te([alt:Tonus solemnis.]e) su(d|vi)am.(cd/efe.|/toS2hhpp2) (,)', '(c3) VI(d) runt(fh~) Te(e) su(d)am.(cd/efe.) (,)'],
  // ℣ am Trennstrich, Text über dem System ohne Silbe, Gruppe mit Leerzeichen (Build 444)
  // Build 453: «V/.» ohne <sp> exportieren – nur so zeichnet exsurge das ℣ (vorher stand «<sp>V/</sp>» wörtlich im Bild);
  // «ij.» vor dem ℣ braucht eigene Klammern, sonst fehlt es im Bild
  ['(c4) ia.(f) <sp>V/</sp>.(::) Cap(f)', '(c4) ia.(f) V/.(::) Cap(f)'],
  ['(c4) a(g) <i>ij.</i> <sp>V/</sp>.(::) M(g)', '(c4) a(g) <i>ij.</i>() V/.(::) M(g)'],
  ['(c4) a(g) V/.(::) Po(d)', '(c4) a(g) V/.(::) Po(d)'],
  ['(c4) a(e) (::) <alt>Hic genuflectitur</alt>() Te(e)', '(c4) a(e) (::) <alt>Hic genuflectitur</alt>() Te(e)'],
  ['(c4) a(e) <i>Chorus repetit</i>( ) At(e)', '(c4) a(e) <i>Chorus repetit</i>() At(e)'],
  // GregoBase-Volltest (Build 453): freistehende Klammerbefehle sind keine Noten/Trennstriche
  ['(c4) de(j)pó([oll:1{1]jl)nens(klk[oll:}]) e(ji)', '(c4) de(j)pó([oll:1{1]jl)nens(klk[oll:}]) e(ji)'],
  ['(c4) má(h)(:)([oh:{]j!kwlk/lv_KJ)nu(jk)', '(c4) má(h)(:)([oh:{]j!kwlk/lv_KJ)nu(jk)'],
  // Text an Umbruch/Custos bleibt erhalten
  ['(c4) tu(f)um.(e.) (::) Lumen.(h+Z-) Quod(h)', '(c4) tu(f)um.(e.) (::) (h+) Lumen.() (Z) Quod(h)'],
  ['(c4) bis.(d.) (::) Parce Dómine.( Z-) 1. Fle(h)', '(c4) bis.(d.) (::) Parce Dómine.() (Z) 1. Fle(h)'],
  // Schlüsselwechsel mitten im Wort, auch mit Note in derselben Gruppe
  ['(c4) a(g) Ae(c4)sti(d)má(fg) b(g)', '(c4) a(g) Ae(c4)sti(d)má(fg) b(g)'],
  ['(c4) a(g) De(c4d)dé(fg) b(g)', '(c4) a(g) (c4)De(d)dé(fg) b(g)'],
  ['(c4) di.(cd) (::) <v>\\textcolor{red}{L}</v>in(c4cd)guis(dh) lo(h)', '(c4) di.(cd) (::) (c4)Lin(cd)guis(dh) lo(h)'],
  ['(c4) a(g) (::) ()* Deus. <sp>R/</sp>. Ne.()', '(c4) a(g) (::) * Deus.() R/. Ne.()'],
  ['(c4) a(g.) (;) * <i>ij.</i>() b(h)', '(c4) a(g.) (;) * <i>ij.</i>() b(h)'],
  // «*» am Trennstrich nicht verdoppeln; TeX «<v>…</v>» und «<sp>*</sp>»
  ['(c4) {ia}.(g.) * ~(;) b(g)', '(c4) {ia}.(g.) * ~(;) b(g)'],
  ['(c4) a(g) (z) <v>(</v><i>In Quadr.</i><v>)</v>() di(f)cit(gh)', '(c4) a(g) (z) <i>In Quadr.</i>() di(f)cit(gh)'],
  ['(c4) a(h_) <sp>*</sp>(,) in(h)', '(c4) a(h_) * (,) in(h)'],
  // Build 454: Oriscus vor gleich hoher Note (exsurge-Absturz, ganzes Stück fehlte); Kopfschlüssel mit Note in derselben Klammer
  ['(c4) Hal(i)le(joj)lú(gi)', '(c4) Hal(i)le(jo/j)lú(gi)'],
  ['<v>\\textcolor{red}{J}</v>am(c4d) lu(d)cis(f)', '(c4) Jam(d) lu(d)cis(f)'],
  // Build 455 (GregoBase-Volltest Lauf 4)
  ['(c4) I<sc>n(c!d)</sc> (::) om(d)', '(c4) I<sc>n</sc>(c!d) (::) om(d)'],
  ['(c4) a(g) (::) <c><i>Ps.</i></c> Ve(g)ni(h)', '(c4) a(g) (::) <i><c>Ps.</c></i>() Ve(g)ni(h)'],
  ['(c4) b(cod..) c(hs<s<s<) d(g)', '(c4) b(co.d.) c(hs<s<s<) d(g)'],
  ['(c3) KY({hr[cs:sol]}er[cs:re]ef!hv)ri(f)e(fhhvGE)', '(c3) KY({hr[cs:sol]/}er[cs:re]/ef!hv)ri(f)e(fh/hvGE)'],  // «s» in «[cs:sol]» ist keine Stropha
  ['(c4) no.(d) (::) <sp>V/</sp>. (c3) Ex(h)súr(h)ge,(h)', '(c4) no.(d) (::) V/.() (c3) Ex(h)súr(h)ge,(h)'],
  ['(c4) a(g) (::) <sp>R/</sp> O(f) jus(f)to(e)', '(c4) a(g) (::) R/. O(f) jus(f)to(e)'],
  ['(c4) es,(f) †(,) et(h) e.(g.) (::) ()', '(c4) es,(f) † (,) et(h) e.(g.) (::)'],
  ['(c4) e(h) stel(`h>)la(g) the(`) re(jh) glo(`)ri(c)', '(c4) e(h) (`) stel(h>)la(g) the(`) re(jh) glo(`)ri(c)'],
  ['(c4) ia.(h) (::Z) vel <sp>R/</sp> Gus(h)tá(h)te(g)', '(c4) ia.(h) (::) (Z) vel() R/. Gus(h)tá(h)te(g)'],
  ['(c4) lem.(f.) (::) <i>Ant.</i>(f+) Qui(g)', '(c4) lem.(f.) (::) <i>Ant.</i>() (f+) Qui(g)'],
  // Build 458: Leerzeichen beim zweiten Speichern (GregoBase-Volltest: 805 → 17 Stücke)
  ['(c4) a(g) be(ih)(::) c(g)', '(c4) a(g) be(ih) (::) c(g)'],
  ['(c4) hó(d)mi(cd)num, (;)qui(d) mé(dg)', '(c4) hó(d)mi(cd) num,(;) qui(d) mé(dg)'],
  ['(c4) a(h) e.(ih) </eu>(::)', '(c4) a(h) e.(ih) (::)'],
  ['(c4) et(f) Spi(f)rí(ghf)tu(fez)i(f!go1h) San(i)', '(c4) et(f) Spi(f)rí(ghf)tu(fe)(z)i(f!go1h) San(i)'],
  // getrennte notenlose Wörter bleiben getrennt
  ['(c4) Ant.() Ps.() <i>Ant.</i>() ij.()', '(c4) Ant.() Ps.() <i>Ant.</i>() ij.()'],
];

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.route(/^https?:\/\//, r => r.abort());
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  await p.waitForTimeout(2500);
  await p.evaluate(() => { try { closeModal(); } catch (e) { /* kein Dialog */ } });

  const stuecke = [];
  const cdir = path.join(ROOT, 'tests/pdf-lesen/cases');
  for (const c of fs.readdirSync(cdir)) {
    const f = path.join(cdir, c, 'expected.json');
    if (!fs.existsSync(f)) continue;
    (JSON.parse(fs.readFileSync(f, 'utf8')).pieces || []).forEach((pc, i) => {
      if (pc.systems) stuecke.push([c + '#' + i, '(' + (pc.clef || 'c4') + ') ' + pc.systems.join('\n')]);
    });
  }

  const res = await p.evaluate(async ([faelle, stuecke]) => {
    const norm = s => s.replace(/^[\s\S]*?%%\s*/, '').replace(/\s+/g, ' ').trim();
    const rund = g => { gregImportGABCString('%%\n' + g, {deferRender: true}); return norm(gregBuildGABC()); };
    const out = {faelle: [], instabil: []};
    for (const [ein, soll] of faelle) { const ist = rund(ein); out.faelle.push([ein, soll, ist]); }
    // Einlesen ≠ Darstellen (Build 453): der Export muss ohne sichtbares Markup gezeichnet werden
    out.bild = [];
    const zeichne = g => new Promise(res => { const el = document.createElement('div'); el.style.cssText = 'position:fixed;left:-9999px;width:800px'; document.body.appendChild(el);
      gregRenderGABCInto(g, el, svg => { res(svg ? [...svg.querySelectorAll('text')].map(t => t.textContent).join(' ') : 'KEIN SVG'); el.remove(); }); });
    for (const [ein] of faelle) {
      gregImportGABCString('%%\n' + ein, {deferRender: true});
      const t = await zeichne(gregBuildGABC());
      if (/[<>\\{}]|KEIN SVG/.test(t)) out.bild.push([ein, t]);
    }
    for (const [id, g] of stuecke) {
      const a = rund(g), c = rund(a);
      if (a !== c) {
        let i = 0; while (i < a.length && a[i] === c[i]) i++;
        out.instabil.push([id, a.slice(Math.max(0, i - 50), i + 30), c.slice(Math.max(0, i - 50), i + 30)]);
      }
    }
    return out;
  }, [FAELLE, stuecke]);
  await b.close();

  let fehler = 0;
  for (const [ein, soll, ist] of res.faelle) {
    if (ist === soll) console.log('ok      ' + ein);
    else { fehler++; console.log('FEHLER  ' + ein + '\n        erwartet: ' + soll + '\n        erhalten: ' + ist); }
  }
  for (const [ein, t] of res.bild) { fehler++; console.log('BILD    ' + ein + '\n        gezeichnet: ' + t); }
  for (const [id, a, c] of res.instabil) { fehler++; console.log('INSTABIL ' + id + '\n        1. Runde: …' + a + '\n        2. Runde: …' + c); }
  if (errs.length) { fehler += errs.length; console.log('Seitenfehler: ' + errs.join(' | ')); }
  console.log(stuecke.length + ' Stücke stabil geprüft, ' + res.faelle.length + ' gezielte Fälle.');
  console.log(fehler ? fehler + ' Fehler' : 'Alles ok.');
  process.exit(fehler ? 1 : 0);
})();
