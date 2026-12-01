// XSS-Probe: Fremde Texte (geteilter Link #n=, Bibliothek/Drive, GABC) mit HTML-Nutzlast in alle Textfelder,
// dann alle Menüs und Dialoge öffnen. Prüft, ob irgendwo ein Element aus der Nutzlast entsteht
// (img#XSSIMG oder Attribut xssattr). Text, der sichtbar als Text erscheint, ist in Ordnung.
//
//   node tests/xss.test.js            (alle Menüpunkte, ca. 2–4 Minuten)
//   node tests/xss.test.js --quick    (nur Laden, Notenbild, Orgel, Eintragsliste)
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const P = '"\'><img src=x id=XSSIMG xssattr=1>';
const QUICK = process.argv.includes('--quick');
// --tief: zusätzlich JEDEN Zeichenkettenwert im Zustand vergiften (ein präparierter Link kann alle Felder frei setzen)
const TIEF = process.argv.includes('--tief');
function poisonDeep(o) {
  if (typeof o === 'string') return o + P;
  if (Array.isArray(o)) return o.map(poisonDeep);
  if (o && typeof o === 'object') { const r = {}; for (const k in o) r[k] = poisonDeep(o[k]); return r; }
  return o;
}

function poisonState(s) {
  const add = v => (v || '') + P;
  s.title = add('T'); s.subtitle = add('U'); s.annotation = add('A'); s.commentary = add('C');
  s.hdrExtra = 'office-part:' + P + ';';
  s.meta = { season: add('S'), genre: add('G'), tags: [add('tag')], txt: add('txt') };
  (s.entries || []).forEach(e => { if (typeof e.syllable === 'string') e.syllable = add(e.syllable); if (typeof e.text === 'string') e.text = add(e.text); });
  if (s.classic) { s.classic.head = { title: add('KT'), subtitle: add('KU') }; s.classic.texts = [{ text: add('Orgeltext'), x: 10, y: 10 }]; }
  return s;
}

async function setup(b) {
  const p = await b.newPage();
  await p.route(/^https?:\/\//, r => r.abort());
  p.on('dialog', d => d.dismiss().catch(() => {}));
  p.on('filechooser', () => {});
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  await p.waitForTimeout(2500);
  const code = await p.evaluate(async ([P]) => {
    try { closeModal(); } catch (e) {}
    gregImportGABCString('name:N' + P + ';\n%%\n(c4) <i>Ant.' + P + '</i>() Al(f)le' + P + '(g)lú(h)ia.(h) (::) <sp>V/</sp>. Te(g)st(h) (::)', {});
    const s = gregBuildStateObject();
    // Bibliothek: Eintrag mit vergifteten Feldern (wie aus Drive)
    try { await gregLibPut({ id: 'xss1', title: 'Lib' + P, gabc: '', state: s, meta: { season: P, genre: P, tags: [P] }, updated: Date.now() }); } catch (e) {}
    return ntShareEncode(s);
  }, [P]);
  return { p, errs, code };
}

async function loadPoisoned(b) {
  const { p, errs } = await setup(b);
  const st = await p.evaluate(async ([P]) => {
    gregImportGABCString('%%\n(c4) Al(f)le(g)lú(h)ia.(h) (::)', {});
    return gregBuildStateObject();
  }, [P]);
  if (TIEF) {
    st.entries.push({ type: 'divisio', div: '::' }, { type: 'special', text: 'x' }, { type: 'textonly', text: 'x' }, { type: 'raw', gabc: '(f)', label: 'x' },
      { type: 'dropcapletter', text: 'x' }, { type: 'directive', text: 'x' }, { type: 'comment', text: 'x' });
    st.sections = [{ title: 'S1', entries: st.entries }, { title: 'S2', entries: st.entries }]; st.multiSection = true;
  }
  const code = await p.evaluate(s => ntShareEncode(s), TIEF ? Object.assign(poisonDeep(poisonState(st)), { version: '1.2', multiSection: true }) : poisonState(st));
  await p.evaluate(c => { location.hash = '#n=' + c; }, code);
  await p.waitForTimeout(1500);
  return { p, errs };
}

const marks = p => p.evaluate(() => {
  const els = [...document.querySelectorAll('#XSSIMG,[xssattr]')];
  const anc = e => { let a = e.parentElement; while (a && !a.id) a = a.parentElement; return a ? '#' + a.id : '?'; };
  return els.map(e => anc(e) + ' ' + (e.parentElement ? e.parentElement.outerHTML.replace(/<img[^>]*>/g, '[IMG]').slice(0, 140) : ''));
});

(async () => {
  const b = await chromium.launch();
  const funde = [];
  const sichtbar = [], geprueft = [];
  const check = async (p, wo) => { geprueft.push(wo); if (await p.evaluate(() => document.body.innerText.includes('id=XSSIMG') || [...document.querySelectorAll('input,textarea')].some(x => x.value.includes('id=XSSIMG'))).catch(() => false)) sichtbar.push(wo); const m = await marks(p); if (m.length) { funde.push(wo + ': ' + [...new Set(m)].join(', ')); await p.evaluate(() => document.querySelectorAll('#XSSIMG,[xssattr]').forEach(e => e.remove())); } };

  let { p, errs } = await loadPoisoned(b);
  await check(p, 'Link geöffnet');
  const schritte = [
    ['Notenbild', 'gregRender()'], ['Eintragsliste', 'gregRefreshList && gregRefreshList()'],
    ['Orgel', "switchTab('editor')"], ['Orgel Anzeige', 'clToggleView()'], ['zurück Choral', "switchTab('greg')"],
    ['Kopf-Bereich', 'gregToggleKopf && gregToggleKopf()'], ['Teilen', 'ntShareShow()'], ['Psalmton', 'ntPsalmToneShow()'],
    ['Text zuerst', 'gregTextFirstShow()'], ['Tastenkürzel', 'gregShortcutHelp()'],
  ];
  for (const [wo, js] of schritte) {
    await p.evaluate(js => { try { closeModal(); } catch (e) {} try { (0, eval)(js); } catch (e) {} }, js).catch(() => {});
    await p.waitForTimeout(500); await check(p, wo);
  }
  // Notenfenster an der ersten Note
  await p.evaluate(() => { try { closeModal(); if (typeof gregOpenFloatEditor === 'function') gregOpenFloatEditor(0); } catch (e) {} });
  await p.waitForTimeout(300); await check(p, 'Notenfenster');

  if (!QUICK) {
    const menus = await p.evaluate(() => [...document.querySelectorAll('[data-onclick^="nt"][data-onclick*="Menu("]')].map(e => e.getAttribute('data-onclick')));
    const seen = new Set();
    for (const m of [...new Set(menus)]) {
      const labels = await p.evaluate(m => {
        document.querySelectorAll('[id$="-pop"]').forEach(e => e.remove());
        const btn = document.querySelector('[data-onclick="' + m + '"]');
        btn.click();
        const pops = [...document.querySelectorAll('body > div')].filter(d => d.style.position === 'fixed' && d.querySelectorAll('button').length);
        const pop = pops[pops.length - 1];
        const l = pop ? [...pop.querySelectorAll('button')].map(x => x.textContent.trim()) : [];
        if (pop) pop.remove();
        return l;
      }, m);
      for (const lab of labels) {
        if (/Selbsttest|Neu laden|Abmelden|Löschen|Neues Stück|Version suchen/.test(lab)) continue;
        const key = m + ' › ' + lab; if (seen.has(key)) continue; seen.add(key);
        await p.close();
        ({ p, errs } = await loadPoisoned(b));
        await p.evaluate(([m, lab]) => {
          try { closeModal(); } catch (e) {}
          const btn = document.querySelector('[data-onclick="' + m + '"]'); btn.click();
          const pops = [...document.querySelectorAll('body > div')].filter(d => d.style.position === 'fixed' && d.querySelectorAll('button').length);
          const pop = pops[pops.length - 1];
          const t = pop && [...pop.querySelectorAll('button')].find(x => x.textContent.trim() === lab);
          if (t) t.click();
        }, [m, lab]).catch(() => {});
        await p.waitForTimeout(900);
        await check(p, key);
        // eine Ebene tiefer: Knöpfe im Dialog
        const n = await p.evaluate(() => document.querySelectorAll('#modal-body button, #modal-btns button').length).catch(() => 0);
        for (let i = 0; i < Math.min(n, 12); i++) {
          const lab2 = await p.evaluate(i => { const bs = [...document.querySelectorAll('#modal-body button, #modal-btns button')]; const x = bs[i]; if (!x) return null; const t = x.textContent.trim(); if (/Löschen|Abbrechen|Schliessen|Selbsttest/.test(t)) return null; x.click(); return t; }, i).catch(() => null);
          if (!lab2) continue;
          await p.waitForTimeout(500);
          await check(p, key + ' › ' + lab2);
        }
      }
    }
  }
  await b.close();
  console.log(geprueft.length + ' Zustände geprüft, Nutzlast sichtbar in ' + sichtbar.length + '.');
  if (process.argv.includes('-v')) console.log('  ' + geprueft.map(w => (sichtbar.includes(w) ? '● ' : '○ ') + w).join('\n  '));
  if (errs.length) console.log('Seitenfehler (nur Hinweis): ' + [...new Set(errs)].slice(0, 5).join(' | '));
  if (funde.length) { console.log('XSS-FUNDE:\n  ' + funde.join('\n  ')); process.exit(1); }
  console.log('Keine eingeschleusten Elemente gefunden.');
})();
