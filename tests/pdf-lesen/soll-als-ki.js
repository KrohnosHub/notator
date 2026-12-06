#!/usr/bin/env node
// Gespeicherte «KI-Antwort» aus dem Soll (Build 468): misst Geometrie und Zuordnung ohne KI-Kosten und ohne Lesefehler.
//   node tests/pdf-lesen/soll-als-ki.js tests/pdf-lesen/cases AUSGABEORDNER FALL [FALL …]   → danach run-neu-playwright.js --mock AUSGABEORDNER
// Nur für Fälle, deren Soll-Systeme auf einer Seite liegen (eine Antwort je Seite).
// Gespeicherte «KI-Antwort» aus dem Soll: Text je Soll-System (Silben mit «-», Wörter mit Leerzeichen, ℣/℟/Ps. als Wörter)
const fs = require('fs'), path = require('path');
const [casesDir, outDir, ...names] = process.argv.slice(2);
function lineText(g) {
  g = g.replace(/<\/?(?:b|sc|ul|c|e|eu|nlba|v|alt)>/g, '');
  const words = [];
  for (const w of g.trim().split(/\s+/)) {
    const syls = []; const re = /([^()]*)\(([^)]*)\)/g; let m;
    while ((m = re.exec(w))) { let t = m[1].replace(/<\/?i>/g, '').replace(/\*/g, '').trim(); if (/^[VR]\/\.?$/.test(t)) t = t[0] === 'V' ? '℣.' : '℟.'; if (t) syls.push(t); }
    if (syls.length) words.push(syls.join('-'));
  }
  return words.join(' ').replace(/\s+/g, ' ').trim();
}
for (const c of names) {
  const e = JSON.parse(fs.readFileSync(path.join(casesDir, c, 'expected.json'), 'utf8'));
  const lines = []; e.pieces.forEach(p => p.systems.forEach(s => lines.push(lineText(s))));
  fs.writeFileSync(path.join(outDir, 'ki-' + c + '.json'), JSON.stringify({lines, modes: [], usage: {input_tokens: 0, output_tokens: 0}}, null, 1));
  console.log(c, lines.length, '|', lines[0]);
}
