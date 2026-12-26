// Notizen im Notenbereich (Build 510, Meldung Matthias): greifen und verschieben mit Maus und Finger, nie eine Neume setzen.
const { chromium } = require('playwright'), path = require('path');
let bad = 0; const ok = (n, c, x) => { if (!c) { bad++; console.log('✗', n, x === undefined ? '' : JSON.stringify(x)); } else console.log('✓', n); };
(async () => {
  const b = await chromium.launch();
  for (const touch of [false, true]) {
    const c = await b.newContext({ viewport: { width: touch ? 820 : 1300, height: 1100 }, hasTouch: touch, isMobile: touch }), p = await c.newPage(), art = touch ? 'Finger' : 'Maus';
    p.on('pageerror', e => ok('kein Fehler', false, e.message));
    await p.route(/^https?:/, r => r.abort());
    await p.goto('file://' + path.resolve(__dirname, '../index.html')); await p.waitForTimeout(2500);
    await p.evaluate(() => { try { closeModal(); } catch (e) {} gregImportGABCString('name: T;\n%%\n(c4) Glo(f)ri(g)a(h) in(g) ex(f)cél(h)sis(g) De(f)o.(f.) (::) Et(f) in(g) ter(h)ra(g) pax(f) ho(g)mí(h)ni(g)bus(f.) (::)'); gregSetMode('details');
      gregEntries.push({ type: 'comment', text: 'Notiz im Notenbereich', anchorNoteIdx: 4, dx: 0, dy: 0 }); gregRefreshList(); });
    await p.waitForTimeout(700);
    const st = () => p.evaluate(() => { const r = document.querySelector('#greg-svg-wrap .greg-comment-text').getBoundingClientRect(), e = gregEntries.find(x => x.type === 'comment'); return { x: r.x, y: r.y, w: r.width, h: r.height, n: gregEntries.length, t: e.text, geist: document.querySelectorAll('.greg-ghost').length }; });
    const cdp = touch && await c.newCDPSession(p), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const a = await st();
    for (const [n, fx, fy] of [['mitten auf', .5, .5], ['3 px unter', .5, 1 + 3 / a.h], ['3 px über', .5, -3 / a.h], ['3 px neben', 1 + 3 / a.w, .5]]) {
      const x = a.x + a.w * fx, y = a.y + a.h * fy;
      if (touch) { await T('touchStart', x, y); await p.waitForTimeout(450); await T('touchEnd'); } else await p.mouse.click(x, y);
      await p.waitForTimeout(550); const q = await st(); ok(art + ': Klick ' + n + ' die Notiz setzt keine Note', q.n === a.n && Math.abs(q.x - a.x) < 1, q);
    }
    for (const steps of touch ? [2, 6] : [1, 6]) {
      const s = await st(), x = s.x + s.w / 2, y = s.y + s.h / 2, dx = -90, dy = 25;
      if (touch) { await T('touchStart', x, y); if (steps > 3) await p.waitForTimeout(400); for (let i = 1; i <= steps; i++) { await T('touchMove', x + dx * i / steps, y + dy * i / steps); await p.waitForTimeout(16); } await T('touchEnd'); }
      else { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, { steps }); await p.mouse.up(); }
      await p.waitForTimeout(600); const q = await st();
      ok(art + ': ziehen (' + steps + ') verschiebt, keine Note', q.n === s.n && Math.abs(q.x - s.x - dx) < 3 && Math.abs(q.y - s.y - dy) < 3, { s, q });
      await p.evaluate(() => gregUndo()); await p.waitForTimeout(500); const u = await st(); ok(art + ': rückgängig', Math.abs(u.x - s.x) < 1 && Math.abs(u.y - s.y) < 1, { s, u });
    }
    const s = await st(), x = s.x + s.w / 2, y = s.y + s.h / 2;
    if (touch) for (let i = 0; i < 2; i++) { await T('touchStart', x, y); await T('touchEnd'); } else await p.mouse.dblclick(x, y);
    await p.waitForTimeout(500);
    ok(art + ': Doppelklick öffnet das Schreibfeld mit dem Text', await p.evaluate(() => document.getElementById('modal-bg').classList.contains('open') && document.getElementById('nt-note-box').textContent) === 'Notiz im Notenbereich');
    // schreiben: Zeilenumbruch, Leerzeile, ein Wort fett/gross/rot, sonst Vorgabe
    const box = p.locator('#nt-note-box'); await box.click(); await p.keyboard.press('Control+a'); await p.keyboard.type('Strophen sieben'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.keyboard.type('am Fest');
    await p.evaluate(() => { const w = document.createTreeWalker(document.getElementById('nt-note-box'), 4), n = w.nextNode(), r = document.createRange(), s = getSelection(); r.setStart(n, 0); r.setEnd(n, 8); s.removeAllRanges(); s.addRange(r); });
    await p.click('.nt-note-bar button[title="Fett"]'); await p.click('.nt-note-bar button[title="Schrift grösser"]'); await p.click('.nt-note-bar button[title="Schrift grösser"]'); await p.click('.nt-note-bar button[title="Farbe rot"]'); await p.click('.nt-note-bar button[title="Zentriert"]');
    ok('Schriftgrösse angezeigt', await p.textContent('#nt-note-size') === '18', await p.textContent('#nt-note-size'));
    const lies = () => p.evaluate(() => { const e = gregEntries.find(x => x.type === 'comment'); return JSON.stringify([e.text, e.rich, e.al]); });
    await p.click('#modal-btns >> text=✓ Übernehmen'); await p.waitForTimeout(500); let n1 = await lies();
    const soll = JSON.stringify(['Strophen sieben\n\nam Fest', [[{ t: 'Strophen', b: 1, i: 1, s: 18, c: '#c0281e' }, { t: ' sieben', i: 1 }], [], [{ t: 'am Fest', i: 1 }]], 'm']);
    ok(art + ': Umbrüche, Grösse, Fett, Farbe, Ausrichtung gespeichert', n1 === soll, n1);
    ok('im Notenbild: 2 Textzeilen, zentriert, Wort fett und gross', await p.evaluate(() => { const s = [...document.querySelectorAll('#greg-svg-wrap .greg-comment-text tspan')]; return s.length === 3 && s[0].getAttribute('font-size') === '18' && s[0].getAttribute('font-weight') === 'bold' && +s[2].getAttribute('x') > +s[0].getAttribute('x') + 5 && s[2].getBoundingClientRect().top > s[0].getBoundingClientRect().bottom; }));
    // erneut öffnen und unverändert übernehmen: nichts ändert sich; ohne Markierung gilt die ganze Notiz
    const hist = await p.evaluate(() => { gregEditComment(gregEntries.find(x => x.type === 'comment')); return gregHistory.length; }); await p.waitForTimeout(200); await p.click('#modal-btns >> text=✓ Übernehmen');
    ok('unverändert übernommen: keine Änderung', await lies() === n1 && await p.evaluate(() => gregHistory.length) === hist, await lies());
    await p.evaluate(() => gregEditComment(gregEntries.find(x => x.type === 'comment'))); await p.waitForTimeout(200); await p.click('.nt-note-bar button[title="Unterstrichen"]'); await p.click('.nt-note-bar button[title="Schrift kleiner"]'); await p.click('#modal-btns >> text=✓ Übernehmen'); n1 = JSON.parse(await lies());
    ok('ohne Markierung: ganze Notiz', n1[1].length === 3 && n1[1].flat().every(r => r.u) && n1[1].flat().map(r => r.s).join() === '16,12,12', n1);
    // fremde Angaben schaden nicht
    ok('fremde Daten bereinigt', await p.evaluate(() => { const l = ntNoteLines({ rich: [[{ t: '<img src=x onerror=alert(1)>', s: 9999, c: 'red;x' }, null, 5], 'x', [{ t: {} }]] }, NT_NOTE_GREG); return l[0][0].s === 72 && !l[0][0].c && l.length === 3; }));
    ok('genau ein Griff', await p.evaluate(() => { gregRefreshList(); return document.querySelectorAll('#greg-svg-wrap .greg-comment-hit').length === 1; }));
    // Löschen und Einfügen über den Knopf
    await p.evaluate(() => gregEditComment(gregEntries.find(x => x.type === 'comment'))); await p.waitForTimeout(150); await p.click('#modal-btns >> text=Löschen'); ok('Löschen', await p.evaluate(() => !gregEntries.some(e => e.type === 'comment')));
    await p.evaluate(() => gregAddComment()); await p.waitForTimeout(150); await p.keyboard.type('Neu'); await p.click('#modal-btns >> text=✓ Übernehmen'); await p.waitForTimeout(400); ok('neue Notiz', JSON.parse(await lies())[0] === 'Neu', await lies());
    await p.evaluate(() => gregSetMode('view')); await p.waitForTimeout(400);
    ok('«Ansehen»: Notiz fest', await p.evaluate(() => getComputedStyle(document.querySelector('#greg-svg-wrap .greg-comment-hit')).pointerEvents === 'none'));
    await c.close();
  }
  await b.close(); console.log(bad ? bad + ' Fehler' : 'Notizen: alles in Ordnung'); process.exit(bad ? 1 : 0);
})();
