# Notator – Hinweise für Claude

Notenprogramm für gregorianische Noten (PWA, GitHub Pages: https://krohnoshub.github.io/notator/).
Stand und Änderungsübersicht: `NOTES.md`, Details im Git-Log.
**Gesammeltes Wissen (Lehren, Entscheidungen von Matthias, exsurge-Eigenheiten, Silbentrennung): `docs/WISSEN.md` – wird unten eingebunden; neue Erkenntnisse und Entscheidungen dort nachtragen.**
**Ältere Branches** (vor der Aufteilung in `src/`) kennen weder diese Datei noch `docs/WISSEN.md`: zuerst `main` hineinmergen, neue Arbeit immer von `main` aus beginnen.

@docs/WISSEN.md

## Zusammenarbeit claude.ai-Projekt ↔ Claude Code
Beide Seiten arbeiten an Notator; **einzige gemeinsame Quelle ist `main`** (Code, `NOTES.md`, `docs/WISSEN.md`).
- **Vor der Arbeit:** `git fetch origin main`; `git log --oneline -15 origin/main` lesen – auch Doku-Commits der anderen Seite.
  Auf dem neuesten `main` aufsetzen; eigene ältere Branches zuerst mit `main` zusammenführen.
- **Nie überschreiben:** kein Force-Push, kein «meine Fassung gewinnt». Bei Abweichungen beide Fassungen vergleichen und
  zusammenführen; was die andere Seite neu weiss, bleibt erhalten.
- **Nach der Arbeit, im selben Commit:** Änderungen kurz in `NOTES.md`, neue Erkenntnisse und Entscheidungen in
  `docs/WISSEN.md` (mit Datum). Was nur im Chat steht, kennt die andere Seite nicht.
- Kleine Schritte, zügig pushen – lange offene Stände führen zu Kollisionen.

## Kommunikation
- Deutsch (Schweizer Schreibweise: «ss» statt «ß»), kurz und konkret. Unsicherheiten offen benennen.
- Vor grösseren Umbauten Vorgehen kurz vorschlagen und bestätigen lassen.

## Code liegt in src/ – index.html wird gebaut
- **Nie `index.html` direkt bearbeiten.** `python3 build.py` erzeugt sie aus `src/`; `python3 build.py --check` prüft.
- `src/shell.html` ist das Gerüst (Kopf, Meta, Skript-Tags). Jede Zeile `@@include PFAD@@` wird durch die Datei bzw. alle Dateien eines Ordners (nach Name sortiert) ersetzt – unverändert, ohne weitere Verarbeitung. Alle Skripte teilen sich weiterhin einen globalen Gültigkeitsbereich (klassische Skripte, keine Module).
- Aufbau:
  - `src/css/` – Stylesheets
  - `src/body.html` – HTML-Gerüst der Oberfläche
  - `src/js/1-start/` – gemeinsame Hilfsfunktionen (Dialog, Skript-Nachladen)
  - `src/js/2-choral/` – Choral-Editor, Import/Export, PDF-Erkennung, Bibliothek, Google Drive
  - `src/vendor/exsurge.js` – Notensatz-Bibliothek (nicht anfassen, ausser bewusst)
  - `src/js/3-orgel-und-mehr/` – Orgelfassung, Wiedergabe, Mappe, Strophen, Teilen, Renderer
  - `src/js/4-klassisch/` – Bereich «Klassisch» (moderne Notation): Modell, ABC/Zeichnen, Editor, Notenfenster, Text, MusicXML, Ablage, Wiedergabe/PDF
- Neue Datei: im passenden Ordner mit Nummer einsortieren (z. B. `145-…js` zwischen 140 und 150); die Reihenfolge ist die Ausführungsreihenfolge.
- Wurde `index.html` doch direkt geändert (z. B. ein älterer Branch): `python3 tools/split.py` überträgt die Änderungen zurück nach `src/` (prüft Byte-Gleichheit).
- `shared/gd-core.js` (Google-Anmeldung, Token, Drive-Fehler) ist die Quelle auch für den Schola-Planer. Nur dort ändern, dann `python3 tools/gd-core-sync.py` (schreibt den Block in `src/js/2-choral/230-google-drive-ablage.js` und baut). Danach die Datei in den Schola-Planer kopieren (`src/gd-core.js`). Token-Schlüssel und Meldungstexte («abgelaufen», «Nicht bei Google», «Drive-Fehler <Status>») werden in beiden Apps ausgewertet.

## Jede Änderung = neuer Build (Vorsicht, main wird parallel weiterentwickelt)
1. **Vorher `git fetch origin main`** und auf dem neuesten Stand aufsetzen.
2. `NOTATOR_BUILD_ID` erhöhen (`src/js/2-choral/190-autosave.js`) **und** `CACHE` in `sw.js` (`notator-vNNN`) – beide höher als auf `origin/main`, nie doppelt.
3. `python3 build.py` (bei geänderten `data-on…`-Attributen vorher `python3 tools/handlers.py`)
4. Tests: `node tests/gd-core.test.js`, `node tests/silbentrennung.test.js`, `node tests/psalmton.test.js` (Psalmton-Assistent, Introitus-Töne gegen den Druck), `node tests/mitlesen.test.js` (Wiedergabe: Tonlängen, Markierung im Choral), `node tests/wiedergabe.test.js` (Orgel-Wiedergabe: gehaltene Töne, Strophen wie gedruckt, Markierung je Strophe), `node tests/psalmton-kopf.test.js` (Psalmton-Assistent: von Hand gesetzte Kopffelder bleiben), `node tests/pdf-geometrie.test.js` («PDF lesen», Geometrie; mit lokalen Scans zusätzlich Vergleich mit dem Python-Prototyp), `node tests/begleitsatz.test.js` (Orgel-Begleitsatz; nach gewollter Änderung der Harmonisierung `--update`), `node tests/visual/run.js` (Bildvergleich des Notenbilds; nach gewollter Darstellungsänderung `--update`), `node tests/gabc-rundlauf.test.js` (GABC-Import/Export stabil über alle Soll-Stücke), `node tests/einfuegen.test.js` (Einfügemarke), `node tests/markierung.test.js` (rote Markierung der bearbeiteten Note), `node tests/klassisch.test.js` (Bereich «Klassisch»; braucht abcjs aus npm oder `KL_ABCJS`), `node tests/abschnitte-laden.test.js` (Stücke mit mehreren Abschnitten nacheinander öffnen), `node tests/tablet-start.test.js` (Startansicht Handy/Tablet/PC), `node tests/langsam-laden.test.js` (Start und Links bei stockend geladener Seite), `node tests/sicherung-tabs.test.js` (nicht gespeicherte Stände: offene, schlafende, geschlossene Tabs, Update), `node tests/episema.test.js` (Episema auf mehreren Noten, Climacus/Rauten nach dem Bearbeiten), `node tests/umbruch.test.js` (Beschriftungen gehen beim Umbruch mit; Orgel braucht abcjs), `node tests/notiz.test.js` (Notizen: greifen, verschieben, Schreibfeld; Maus und Finger), `node tests/akkorde-strophen.test.js` (Orgel: Akkorde auf andere Strophen übertragen; braucht abcjs), `node tests/strophen.test.js` (Strophen-Assistent: Kehrvers, 1. Strophe, Silbentrennung), `node tests/kopfzeile.test.js` (Kopfzeile ohne Überlappung, 320–1280 px), `node tests/ki-proxy.test.js` (KI-Proxy: Zugang, Kostengrenzen, Zusammenspiel mit der App; Node ≥ 22.13), `node tests/eigene-ablage.test.js` (Schutz fremder Stücke, eigener Ordner je Nutzer), `node tests/konflikte.test.js` (Speichern: neuere Fassung auf anderem Gerät/Tab, Doppelspeichern), `node tests/offline-sw.test.js` (offline nach einem Update), `node tests/robust.test.js` (voller Speicher, beschädigte Dateien, grosse Bibliothek, Bediengrösse Tablet), `node tests/gregobase-proxy.test.js` (Ersatzfassung des GregoBase-Proxys), `node tests/gregobase-suche.test.js` (GregoBase-Suche ohne Netz; den echten Dienst prüft die tägliche GitHub-Prüfung «GregoBase live», `tests/gregobase-live.test.js`), `node tests/xss.test.js --tief` (fremde Texte in allen Feldern; ohne `--tief` und mit `--quick` schneller), `node tests/csp.test.js` (Bibliothekspfade in der CSP), `node tests/noh.test.js` (NOH: CSP, Knöpfe), `node tests/asteriskus.test.js` (Orgel: Atemzeichen beim «*» der Intonation; braucht abcjs), `node tests/antiphon.test.js` (Antiphon mit Versen: Stichwort, Dialog, Wiedergabe; braucht abcjs), `node tests/orgel-menue.test.js` (Orgel: neuer Akkord per Menü, Text ohne Noten; braucht abcjs), `node tests/registrierung.test.js` (Orgel: Registrierung und Spielhinweise; braucht abcjs), `node tests/orgel-klassisch.test.js` (Orgelfassung nach «Klassisch», Ton für Ton; braucht abcjs), `node tests/ueben.test.js` (Ansicht «Üben» für den Schola-Planer, Choral oder mit Orgel, Tonhöhe der Wiedergabe), `node tests/gregobase-stichprobe.test.js` (324 GregoBase-Stücke gegen erwartete Befunde; nach gewollter Verbesserung `--update`).
5. `python3 tools/check-version.py` prüft Build-Nummer und Cache gegen `origin/main`.
6. Kurz vor dem Mergen nochmals gegen den neuesten `main` prüfen; bei Kollision Nummern neu vergeben.
7. Commit-Titel: `Build NNN: Kurzbeschreibung`.
8. **Direkt nach `main` pushen** (Entscheid Matthias 15.11.2026: Entwicklungsphase, nur er nutzt Notator, live testen ist am einfachsten) – kein Pull Request nötig. Vorher alle Tests aus Schritt 4 und 5 lokal ausführen, denn `main` ist sofort live (GitHub Pages). Keine grossen Binärdateien (PDFs, Scans) in die Historie von `main` bringen. Sobald weitere Personen Notator nutzen: wieder auf Pull Requests umstellen.
Die GitHub Action «Tests» läuft bei jedem Push nach `main` (und bei PRs: Build aktuell, gd-core, Build-Nummer/Cache höher als auf dem Ziel-Branch, Bildvergleich gegen den Ziel-Branch (nur Hinweis, gewollte Änderungen erlaubt)). Schlägt sie nach einem Push fehl: sofort korrigieren.

## Sicherheit
- Texte aus Links (`#n=`, `#song=`), Drive, GregoBase, PDFs sind fremde Daten: nie ungefiltert per `innerHTML` einsetzen. `showModal(title, body)` setzt `body` als Text; für Attribute `ntEscAttr` verwenden.
- Das Google-Token hat Vollzugriff auf Drive (`auth/drive`, nötig für das Konzept) und liegt im localStorage von `krohnoshub.github.io`, gemeinsam mit Schola-Planer und Gesangs-App: Script-Injection in einer dieser Apps gefährdet das ganze Drive.
- **Fremde Drive-Dateien nie ändern** (Build 488): Jeder schreibende Zugriff auf eine bestehende Datei läuft über `gdUpload`, `gdUploadBlob` oder `gdPatchOwn` (prüfen `ownedByMe`). Nie direkt `gdFetch` mit `PATCH`/`DELETE`. Neue Dateien in `ntHomeFolder()`, nicht in `NOTATOR_GDRIVE_FOLDER_ID`.
- PDF.js nur mit `isEvalSupported: false` verwenden.
- **Content-Security-Policy** (Meta-Tag in `src/shell.html`): Inline-Skripte nur per Hash – `build.py` setzt die Hashes automatisch. Skripte sind nur von genauen Pfaden erlaubt (z. B. `…/pdf.js/3.11.174/`) – bei einem Versionswechsel den Pfad mit anpassen. Neue externe Hosts (Skripte, APIs, Bilder) bewusst in der passenden Direktive ergänzen, sonst blockiert der Browser sie (Konsole: «Refused to …»).
- **Keine Inline-Handler** (`onclick="…"`): In `src/body.html` stattdessen `data-onclick="…"` (bzw. `data-oninput` …) schreiben und `python3 tools/handlers.py` ausführen – das erzeugt `src/js/1-start/005-handler.js` (nicht von Hand ändern). In HTML-Strings im JS: Element nach dem Einsetzen per `el.onclick = …`/`addEventListener` verbinden.
- Kein `eval`, kein `new Function`, keine Strings in `setTimeout` (CSP).
