# Lesemodelle für Notators Notenleser

Netze von **homr** (https://github.com/liebharc/homr, Veröffentlichung `onnx_checkpoints`), Lizenz **CC BY-SA 4.0**
(https://creativecommons.org/licenses/by-sa/4.0/). Diese Fassungen stehen unter derselben Lizenz.

**Geändert für Notator (25.12.2026):** `segnet` und `encoder` auf 8 Bit verkleinert, `*-gpu` auf halbe Genauigkeit umgerechnet, `decoder` als Schleife
umgebaut (liest ein Notensystem in einem Aufruf und gibt die Wahrscheinlichkeiten mit aus); `staff_*` unverändert. In Teile zu 15 MB zerlegt.
Erzeugt mit `klassisch-test/quelle/modelle/bauen.py` im Branch `main`; Prüfsummen in `klassisch-test/modelle.json`.

Dieser Branch hat keine gemeinsame Geschichte mit `main` und wird nie dorthin zusammengeführt.
