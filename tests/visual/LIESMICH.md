# Bildvergleichstest (Vorschau)

Rendert die GABC-Stücke in `cases/` im Notator (lokal, ohne Netz) und vergleicht
das Notenblatt Pixel für Pixel mit den Referenzbildern in `baseline/`.

    node tests/visual/run.js           # vergleichen, Exitcode 1 bei Abweichung
    node tests/visual/run.js --update  # Referenzbilder neu schreiben (nach gewollter Änderung)

Bei Abweichung: `tests/visual/diff/bericht.html` (Referenz | Neu | Unterschied in Rot).
Neuer Testfall: `.gabc`-Datei in `cases/` ablegen, einmal mit `--update` laufen lassen.
Nur Playwright nötig. Referenzbilder sind an Chromium und die Schriften der Maschine
gebunden (in CI immer dieselbe Umgebung verwenden).

**Handy-Ansicht (seit 04.12.2026):** zusätzlich vier Bilder der ganzen Oberfläche bei 412 × 915 px
(`handy-1-noten`, `handy-2-notenfenster`, `handy-3-orgel`, `handy-4-menue`). Die Orgelansicht braucht abcjs lokal:
`npm install --no-save abcjs@6.7.1` (oder `VISUAL_ABCJS=/pfad/abcjs-basic-min.js`); ohne wird sie übersprungen.
Die Build-Nummer im Menü wird vor dem Bild durch «NNN» ersetzt.
