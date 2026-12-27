# Klassisch-Testseite – Quelltext

Testseite für Etappe 0 des Bereichs «Klassisch»: liest gedruckte Noten in moderner Notation direkt im Browser.
Live: https://krohnoshub.github.io/notator/klassisch-test/ · Lizenz dieses Ordners: AGPL-3.0 (`../LICENSE`), unabhängig vom übrigen Repo.

- `worker.ts` – Ablauf je Seite: Bild vorbereiten, Kacheln einteilen, Systeme ordnen, Notensysteme lesen, MusicXML; verteilt die Rechenarbeit auf Helfer; liefert auch die Lage von Systemen und Notenköpfen (`lage`) und die Wahrscheinlichkeit je Note (`sicher`).
- `helfer.ts` – rechnet mit den Netzen; gebaut als `../helfer.js` (Prozessor) und `../helfer-gpu.js` (Grafikkarte, WebGPU). `probe.ts` prüft die Grafikkarte, `laden.ts` holt die Modelle, `zeichenleser.ts` ersetzt beim Bauen homrlys `transformer.ts`.
- `breven.ts` – vergleicht die Lesung mit dem Bild: Rezitationstöne (Kasten) nach ihrer Höhe setzen, ausgelassene Noten ergänzen, Erfundenes weglassen, gedruckte Striche (Taktstrich, halber und kleiner Strich) von Zeilenende und Handschrift unterscheiden, fehlende Schlüssel aus der vorigen Zeile übernehmen. Prüfung: `node breven.test.mjs`.
- `modelle/` – verkleinert homrs Netze (`bauen.py`); die fertigen Dateien liegen im Branch `modelle`.
- `homrly/` – unveränderte Kopie von https://github.com/goodgriefgnome/homrly, Commit `8e05e80de4e4e1169d3b4fb9802d3be28df41d89`
  (AGPL-3.0; `vendor/opencv/opencv.mjs`: Apache 2). Browser-Fassung von homr, https://github.com/liebharc/homr (AGPL-3.0).
- `../app.js`, `../stil.css`, `../index.html`, `../sw.js` – Oberfläche, ohne Bauschritt.
- `../modelle.json` – Herkunft und SHA-256 der Modelle (homr, CC BY-SA 4.0, für Notator verkleinert). Sie liegen im Branch `modelle`, nicht in `main`.
- `../ort/` – Teil von onnxruntime-web 1.31.1 (MIT).

Bauen: `cd homrly && npm ci --ignore-scripts && cd .. && node bauen.mjs` schreibt `../worker.js`, `../helfer.js` und `../helfer-gpu.js`.
