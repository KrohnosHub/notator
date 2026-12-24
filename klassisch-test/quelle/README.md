# Klassisch-Testseite – Quelltext

Testseite für Etappe 0 des Bereichs «Klassisch»: liest gedruckte Noten in moderner Notation direkt im Browser.
Live: https://krohnoshub.github.io/notator/klassisch-test/ · Lizenz dieses Ordners: AGPL-3.0 (`../LICENSE`), unabhängig vom übrigen Repo.

- `worker.ts` – Ablauf: Modelle laden (Prüfsumme, IndexedDB), Seite zweimal lesen (unverändert, geglättet); liefert neben MusicXML auch die Lage von Systemen und Notenköpfen (`lage`).
- `homrly/` – unveränderte Kopie von https://github.com/goodgriefgnome/homrly, Commit `8e05e80de4e4e1169d3b4fb9802d3be28df41d89`
  (AGPL-3.0; `vendor/opencv/opencv.mjs`: Apache 2). Browser-Fassung von homr, https://github.com/liebharc/homr (AGPL-3.0).
- `../app.js`, `../stil.css`, `../index.html`, `../sw.js` – Oberfläche, ohne Bauschritt.
- `../modelle.json` – Herkunft und SHA-256 der Modelle (homr, CC BY-SA 4.0). Sie liegen nicht in diesem Repo.
- `../ort/` – Teil von onnxruntime-web 1.31.1 (MIT).

Bauen: `cd homrly && npm ci --ignore-scripts && cd .. && node bauen.mjs` schreibt `../worker.js`.
