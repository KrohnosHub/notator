# Notator – Stand Build 544 (02.01.2027)

Live: https://krohnoshub.github.io/notator/ (GitHub Pages, Repo KrohnosHub/notator). Arbeitsweise: `CLAUDE.md`;
Lehren, Entscheidungen von Matthias und exsurge-Eigenheiten: `docs/WISSEN.md`; Orgel-Begleitsatz: `docs/begleitsatz-regelwerk.md`.
Diese Datei gibt nur den Überblick; Einzelheiten stehen im Git-Log (`Build NNN: …`).

## Aufbau

- Code in `src/` (CSS, `body.html`, JS in `1-start/`, `2-choral/`, `3-orgel-und-mehr/`, `4-klassisch/`, `vendor/exsurge.js`); `python3 build.py` erzeugt `index.html`.
- Tests: `tests/xss.test.js`, `tests/csp.test.js`, `tests/gd-core.test.js`, `tests/silbentrennung.test.js`, `tests/pdf-geometrie.test.js`, `tests/begleitsatz.test.js`, `tests/visual/run.js` (Bildvergleich), `tests/noh.test.js` (NOH), `tests/gregobase-stichprobe.test.js` (324 GregoBase-Stücke); GitHub Action «Tests» bei jedem Push.
- Content-Security-Policy mit Skript-Hashes (setzt `build.py`), keine Inline-Handler (`tools/handlers.py`).
- Google-Drive-Kern `shared/gd-core.js`, gemeinsam mit dem Schola-Planer.
- GregoBase über eigenen Proxy (Cloudflare Worker).

## Build 544 (02.01.2027)
- **«Üben» mit Orgelfassung:** Auswahl «Nur Choral | Mit Orgel» in der Leiste. Gespielt wird der Orgelsatz des Stücks (mit eigenen Akkorden), mitgelesen weiter im Choral. Umschalten während des Spielens geht an derselben Note weiter; Tempo, Tonhöhe, Klang, Antippen einer Note und Abschnittswahl wirken auf beide. Die Wahl bleibt auf dem Gerät gemerkt. Keine Auswahl bei Stücken ohne Begleitsatz und bei «Klassisch».

## Build 543 (02.01.2027)
- **Orgelfassung in «Klassisch» weiterbearbeiten:** Orgel → «Datei» oder «Exportieren» → «🎶 In «Klassisch» weiterbearbeiten …». Der Satz wird ein eigenes Stück, in dem sich jede Stimme einzeln ändern lässt (S A | T B, mit Pedalsystem drei Systeme, ohne Begleitsatz eine Stimme); Choral und Orgelfassung bleiben unverändert. Liqueszenz und Episem haben dort keine Entsprechung, freie Notizen werden nicht übernommen. Test `tests/orgel-klassisch.test.js`.

## Build 542 (02.01.2027)
- Orgel: **Registrierung und Spielhinweise** je Stück bzw. Abschnitt («🎛 Registrierung» in der Leiste): Block zwischen Kopfzeile und erstem System, mit Bausteinen und den zuletzt verwendeten Registrierungen. Registerwechsel und kurze Hinweise über einer Silbe per Klick auf die Note. Sichtbar in Anzeige, PDF, Mappe und MusicXML. Test `tests/registrierung.test.js`.
- Orgel, Menü «Datei»: «PDF …» und «Teilen …» meinen jetzt die Orgelfassung (vorher den Choral), und der Export als ABC/MusicXML steht dort wieder.

## Build 541 (02.01.2027)
- **Orgel, Antiphon im Modus I mit Psalmversen:** Das b der Psalmton-Mediante macht die Antiphon nicht mehr äolisch. Pueri Hebraeorum I und II stehen auf F mit 3♭ wie in der NOH (vorher 4♭). Nur bei Stücken mit Stichwort nach den Versen; andere Stücke unverändert.

## Build 540 (02.01.2027)
Kleinere Schwachstellen aus der Gesamtprüfung:
- Ist der Browserspeicher voll, warnt eine Leiste, dass ungespeicherte Änderungen nicht mehr gesichert werden; vorher werden alte Sicherungen entfernt.
- Suche nach der Drive-ID ohne jedes Mal alle Stücke zu lesen (Offline-Abgleich, Öffnen).
- jsPDF 2.5.1 → 4.2.1 (Sicherheitslücken); Notenbild im PDF bildpunktgleich.
- Tablet: Knöpfe und Auswahlfelder mindestens 34 px hoch.
- GregoBase-Proxy: Ersatzfassung im Repo (`workers/gregobase-proxy/`, `docs/gregobase-proxy.md`), täglich live geprüft.
- Dateien ohne `entries` bringen Notator nicht mehr zum Absturz; der NOH-Test schlägt nicht mehr zufällig fehl.

## Build 539 (02.01.2027)
- **Speichern überschreibt keine neuere Fassung mehr** (Choral und «Klassisch»): Wurde das Stück auf einem anderen Gerät oder in einem anderen Tab gespeichert, fragt Notator: als Kopie speichern, neuere laden, überschreiben oder später. Der automatische Abgleich überschreibt dann nicht, die Bibliothek zeigt «⚠ zwei Fassungen».
- Zweimal rasch speichern: Scheitert der zweite Upload, bleibt der letzte Stand lokal erhalten und wird nachgeholt (vorher ging er verloren).
- **Offline nach einem Update:** Orgelansicht, PDF und Klänge bleiben verfügbar; Bibliotheken und die Klänge des gewählten Instruments werden vorab geladen.
- Tests `tests/konflikte.test.js`, `tests/offline-sw.test.js`.

## Build 538 (02.01.2027)
- Orgel: **Ein Zeilenwechsel führt nicht mehr zu einem neuen Akkord.** Der Akkord klingt über die Zeile weiter und wird mit Bindebogen in beiden Zeilen gezeichnet; «Akkord der vorigen Note weiterklingen» und «Neuer Akkord ab dieser Note» stehen auch am Zeilenanfang.
- Der automatische Satz hängt nicht mehr von der Blattbreite ab. In bestehenden Stücken ändern sich dadurch automatische Akkorde; eigene bleiben.

## Build 537 (01.01.2027)
- **Orgel, Modus IV (Meldung Matthias, Kyrie XVIII):** Beginn, Doppelstriche und der Akkord vor dem Schluss folgen jetzt der NOH (Regelwerk, Abschnitt 19). Die Vorzeichnung 1♯ stimmt; «lokrisch» heisst neu «III./IV. Ton».
- **Choral, Text ohne Noten (Meldung Matthias, Crucem tuam):** steht nach einem Trennstrich rechts davon, nicht mehr zentriert darunter.

## Build 536 (01.01.2027)
- **Orgel, Grundton bei Introitus und Responsorium (Meldung Matthias, Nos autem):** kommt jetzt aus der Antiphon, nicht aus dem Psalmton oder dem wiederholten Anfang am Schluss. Damit gelten die Regeln des richtigen Modus; die vielen aufgelösten Vorzeichen in der Begleitung fallen weg (Regelwerk, Abschnitt 18).
- Der wiederholte Anfang am Schluss bekommt dieselben Akkorde wie am Anfang. Gespeicherte Stücke behalten Tonhöhe und von Hand gewählte Akkorde.

## Build 535 (01.01.2027)
- **Strophen-Assistent (Meldung Matthias, Vexilla Regis):** Hymnen mit eigenen Noten je Strophe, bei denen die Nummer unter dem Doppelstrich steht (GregoBase), werden vollständig erkannt (vorher nur bis Strophe 2).
- «Übernehmen» behält Doppelstriche, Strophennummern, den Beginn auf neuer Zeile und von Hand gesetzte Seitenumbrüche. Die Rückfrage nennt die Strophen, deren Noten von der Vorlage abweichen.

## Build 534 (01.01.2027)
- **Choral, ℣. beim Zeilenumbruch (Meldung Matthias, De ore leonis):** ℣., ℟., Ps., Vs., Ant. stehen nie mehr allein am Zeilenende, sondern am Anfang der neuen Zeile vor ihrem Text – beim Umbruch nach Breite, beim festen Umbruch und im PDF.

## Build 533 (01.01.2027)
- **Orgel, «Neuer Akkord ab dieser Note» (Meldung Matthias, Attende Domine):** wirkte nicht auf einer Achtel vor einer längeren Note. Behoben; das Menü bleibt danach offen, damit der Akkord gleich gewählt werden kann.
- **Orgel, Text ohne Noten (Meldung Matthias, Parce Domine):** «3x wiederholen» erschien als «x wiederholen» – behoben. Der Text ragt nicht mehr über das Zeilenende; ist er viel zu lang, geht das letzte Wort mit ihm auf die neue Zeile.

## Build 532 (01.01.2027)
- **Antiphon mit Versen (Meldung Matthias, Lumen ad revelationem):** «📜 Strophen …» erkennt den Aufbau Antiphon – Vers – Stichwort («Lumen.») und zeigt einen eigenen Dialog: nach jedem Vers Stichwort, ganze Antiphon oder nichts; Vers auf neuer Zeile; Verse entfernen; Antiphon-Ende wählbar. Ohne Stichwort über den Knopf «Antiphon mit Versen …» im Strophen-Dialog.
- **Orgel:** Das Stichwort steht hinter dem Schlussstrich des Verses (wie in der NOH), nicht mehr vor dem nächsten Vers; der Stern in «Lumen. \* ‖» bleibt beim Stichwort.
- **Wiedergabe (Orgel und Choral):** Beim Stichwort erklingt die ganze Antiphon, auch beim Start ab einer Stelle; abschaltbar je Stück (`notator-antiphon-repeat: off`).

## Build 531 (01.01.2027)
- **Orgel, Vorzeichnung im 2. Modus (Meldung Matthias, Sanctus XII):** Kommt in der Melodie kein h vor, steht das b in der Vorzeichnung (D: 1♭, Fis: 3♯ statt 4♯), wie meist in der NOH. Die automatischen Akkorde verwenden dort b statt h; von Hand gewählte bleiben. Der 1. Modus ist unverändert.

## Build 530 (01.01.2027)
- **GregoBase-Import, Modus doppelt in der Annotation (Meldung Matthias, Unus militum: «Comm. / 7. / 7»):** Bringt das Stück schon eine Annotation mit dem Modus mit («7.», «VII», «Intr. 6to.»), ergänzt Notator ihn nicht mehr. Fehlt er dort, kommt er wie bisher dazu. Gespeicherte Stücke bleiben unverändert.

## Build 529 (01.01.2027)
- **Orgel, Asteriskus (Meldung Matthias, Cogitatiónes Cordis):** neuer Knopf «\* ohne Pause / \* mit Atempause» bei «Satz», je Stück gespeichert, Vorgabe ohne. Eingeschaltet steht am «\*» der Intonation ein Atemzeichen mit Akkordwechsel, auch in der Wiedergabe (Orgel und Choral). Der Knopf erscheint nur, wenn dort noch kein Trennstrich steht. Choralnoten unverändert. Warum nicht automatisch: `docs/begleitsatz-regelwerk.md`, Abschnitt 16.

## Build 528 (01.01.2027)
- **Ansicht «Üben» (Auftrag Matthias, Idee aus Square Note):** `#ueben=<Drive-ID>&titel=…`, aufgerufen vom Schola-Planer (Knopf «♪ Üben», dort in einem Rahmen). Nur Noten, Abspielen mit Mitlesen, Note antippen = ab dort, Anfangston, Tempo, Tonhöhe, Klang, Grösse. Speichert nichts. Auch für mehrstimmige Stücke («Klassisch»), dort ohne Tonhöhe. Test `tests/ueben.test.js`.
- **Tonhöhe der Choral-Wiedergabe:** unter «Tempo und Klang» (♪) in Halbtönen, mit Angabe des Anfangstons und «wie Orgel». Nur der Klang, je Stück auf dem Gerät gemerkt. Tempo, Klang und Tonhöhe wirken jetzt sofort, auch während der Wiedergabe.
- Service Worker löscht nur noch eigene alte Caches (vorher auch den Offline-Speicher der Schola-Planer-Oberfläche).

## Build 527 (01.01.2027)
- **Psalmton-Assistent, neue Art «Graduale (1955)» (Auftrag Matthias, Vidérunt omnes):** verzierter Ton («Ton plus orné») aus «Graduels, Versets de l'Alleluia et Traits», Töne 1, 2, 3, 5 und 7. Eine Zeile = Graduale, zweite Zeile = ℣. Alle 14 Stellen des Buches stimmen Ton für Ton mit dem Druck überein (`tests/psalmton.test.js`).
- **Kadenzen in allen Psalm- und Introitustönen korrigiert:** Nebenakzente, wo mehr als zwei unbetonte Silben zusammenstehen («laudábilís in saécula», «génuí te»); in Ton 1 (feierlich und Introitus), 3 und 7 (feierlich und Introitus) steht der Zusatzton bei «Dóminus», «orta est» vor der Doppelnote, wie gedruckt. Bereits gesetzte Stücke ändern sich nicht.

## Build 526 (01.01.2027)
- **Orgel, Episema auf mehreren Noten (Meldung Matthias, Vidérunt omnes, «De-i»):** Stehen die Episemata gehäuft hinter der letzten Note («fhg___», GregoBase-Schreibweise), werden jetzt alle betroffenen Noten als Viertel gesetzt, nicht nur die letzte. Gilt auch für Begleitsatz, Wiedergabe und MusicXML.

## Build 525 (30.12.2026)
- «Klassisch», Text vom Blatt: Silben, durch die ein Bindebogen, ein Notenhals oder Handschrift läuft, landen auf der richtigen Note (Meldung «Mater amabilis»). Strophen desselben Systems stützen sich gegenseitig; ein übersehener Trennstrich («vi-dica») wird nach den Nachbarstrophen ergänzt.

## Build 524 (30.12.2026)
- Orgel: Änderungen einer Strophe auf die anderen übertragen (Strophen mit eigenen Noten, im selben oder in eigenen Abschnitten). Im Akkordmenü oben: Häkchen «Änderungen in allen N Strophen» (Akkord, Art, Lage, Akkordwechsel gelten gleich überall; wird mit dem Stück gespeichert), «Eigene Akkorde in die anderen übernehmen», «Zeilenumbrüche in die anderen übernehmen». Test `tests/akkorde-strophen.test.js`.

## Build 523 (29.12.2026)
- Build-Nummer steht auf allen Geräten in der Kopfzeile (Handy: klein unter den Knöpfen rechts).
- «Klassisch»: Akkorde stehen dicht über den Noten; Hinweise («Getragen», «a tempo») und Lautstärke kommen daneben oder darüber und schieben die Akkordreihe nicht mehr nach oben.
- «Klassisch»: gemeinsamer Schluss aller Strophen mit geschweifter Klammer, beim Lesen vom Blatt erkannt; von Hand mit «}» im Notenfenster (Zeile «Silbe») oder im Textfenster.
- «Klassisch»: Zeile mit Titel, Untertitel (mehrzeilig), Links und Rechts wie im Orgel-Reiter; Klick auf den Titel im Notenbild öffnet das Feld. Beim Lesen vom Blatt werden Titel und Namen in leere Felder übernommen.
- «Klassisch»: Haltelinie nach der letzten Silbe («Freud ___») nur noch auf Wunsch («Stück …»).

## Build 522 (29.12.2026)
- Begleitsatz: keine automatischen Septakkorde mehr innerhalb der Phrasen (versuchsweise). Schlussformeln und von Hand gewählte Akkorde bleiben. Gilt für alle Stücke, weil der Satz bei jedem Öffnen neu berechnet wird.

## Build 521 (28.12.2026)
- «Klassisch»: Ist ein API-Key hinterlegt (oder eine freigeschaltete Anmeldung gültig), werden Liedtext, Akkorde und Angaben gleich nach dem Übernehmen eines gelesenen Blatts gelesen – ohne zweiten Schritt. «Ohne Text weiter» bricht ab, ↩ nimmt nur den Text zurück, ein Häkchen im Dialog schaltet es ab. Ohne Zugang bleibt es bei zwei Schritten.

## Build 520 (28.12.2026)
- «Klassisch»: bis vier Systeme und acht Stimmen (vorher zwei und vier). Neue Besetzungen: Oberstimme und Chor, S | A | B, S | A | T | B, zwei Violinschlüssel. Der Platz zwischen den Systemen richtet sich je Zeile nach dem Text.
- «Klassisch»: Akkorde (deutsche Namen) und Lautstärke im Notenfenster, im Notenbild, PDF und MusicXML; Akkorde werden mittransponiert.
- «Text und Angaben vom Blatt lesen»: liest auch Akkorde, Lautstärke und Vortragsangaben (abschaltbar).
- Notenleser: zwei Violinschlüssel bleiben; steht der Schlüssel nur in der ersten Zeile, gilt er weiter; unsicher nur noch, wo das Bild wirklich Zweifel lässt; Noten ohne gelesenen Ton werden nach dem Bild gesetzt.

## Build 519 (27.12.2026)
- Notenleser: Taktstriche, die nicht im Blatt stehen (am Zeilenende, von Hand gezogen), werden nicht mehr übernommen. Kleine und halbe Striche kommen als Divisio.
- «Klassisch»: Atempause als Vorgabe eine Viertel (vorher zwei). Selbst eingestellte Werte bleiben.
- «Klassisch»: Teilen-Links sind bei eingelesenen Stücken weniger als halb so lang.
- MusicXML-Import: Schlussstrich «heavy-heavy» wird als Schlussstrich gelesen.

## Build 518 (27.12.2026)
- «Klassisch» zeigt beim Bearbeiten an jedem Zeilenende, warum die Zeile dort endet: grau = automatisch, blau = fester Umbruch, rot = neue Seite, orange = Abschnittsende. Klick auf das Zeichen: festhalten, entfernen, neue Seite, Abschnitte verbinden.
- «Klassisch»: «⏎» im Notenfenster setzt den Umbruch direkt vor die gewählte Note, auch mitten im Takt.
- «Klassisch»: Seitenvorschau «▤ Seiten» wie in Choral und Orgel; neue Seite an jeder Zeile möglich (Vorschau und PDF). Blatt in A4-Höhe.
- Orgel: Breitenregler im 🔍-Feld wie in Choral und «Klassisch».

## Build 517 (27.12.2026)
- «Klassisch»: Klick auf einen Taktstrich öffnet sein Menü; «Strich entfernen» lässt den Takt in den nächsten hineinlaufen.
- «Klassisch»: Abschnitte verbinden (Strich am Abschnittsende, «Takt ▾» oder «Stück …»), einzeln oder alle auf einmal. Neu eingelesene Seiten mit gleicher Tonart und Taktart laufen von selbst im selben Abschnitt weiter.
- «Klassisch» ohne Taktart: Takte dürfen am Zeilenende geteilt werden (am liebsten nach einem Satzzeichen, nie mitten im Wort) – keine halbleeren Zeilen mehr.
- «Klassisch»: Unsichtbare Pausen aus einer Lesung, die Tenor und Bass gegen die Oberstimmen verschoben, fallen beim Öffnen weg.

## Build 516 (26.12.2026)
- «Klassisch»: Stimme im Notenfenster wählbar. Klick unter oder über eine Note setzt die zweite Stimme im selben System, statt die erste zu ersetzen.
- «Klassisch»: «▭ Bereich» wie im Choral – erste und letzte Note antippen, dann in allen Stimmen kopieren, verschieben, duplizieren oder löschen; auch an den Anfang oder ans Ende. Umschalten auf eine einzelne Stimme.
- Kopierte Noten einer Stimme behalten beim Einfügen in eine andere Stimme ihre Takte.

## Build 515 (26.12.2026)
- **Leiste «Nicht gespeicherte Stände» (Meldung Matthias):** nennt je Stück, was anders ist als gespeichert (Seitenbreite, Akkorde/Tonart, Tempo, Noten oder Text …). Ist alles gespeichert, erscheint das Stück nicht.
- Vom Browser schlafen gelegte Tabs werden nicht mehr als geschlossen gemeldet, sondern als «vielleicht noch offen»; nach «Später» ist dafür 12 Stunden Ruhe.
- Nach einem Update gilt ein gespeichertes Stück beim Neuladen weiter als gespeichert (vorher in «Klassisch» fälschlich als geändert).

## Build 514 (26.12.2026)
- **Credo I, Tonart (Meldung Matthias):** Stücke mit Finalis E bekommen wegen einzelner b in der Melodie keine b-Vorzeichnung mehr: auf Fis 2♯ («phrygisch») statt 1♯ («lokrisch»), das b steht als Auflösungszeichen – wie in der NOH.
- **Teilschlüsse im Modus IV** nach Auszählung der NOH (Credo I): Schluss auf G → C-Dur, auf A → a-Moll, auf E → a-Moll oder C-Dur, auf D → d-Moll; nicht mehr e-Moll oder G-Dur. Kein h im Akkord, wo die Phrase b singt.
- Psalmton wird nicht mehr erkannt, wenn in einem langen Stück nur vereinzelt lange Tonwiederholungen vorkommen (Credo II).

## Build 513 (26.12.2026)
- «Klassisch», Wiedergabe: Die Pause nach jedem Satzzeichen und nach gesetzten Atem- und Divisio-Zeichen dauert zwei Viertel. Neuer Regler «Atempause» (0–4 Viertel, je Stück) unter «Stimmen, Tempo».
- Rezitationstöne: Vorgabe ein ganzes Viertel je Silbe (100 % statt 50 %), einstellbar 25–150 %.

## Build 512 (26.12.2026)
- **Notenleser als Fenster in Notator** (Wunsch Matthias): «Noten aus PDF oder Bild lesen» öffnet ein Fenster im selben Tab, «Übernehmen» legt das Blatt im selben Tab ab. Verkleinern lässt weiterlesen. Ist in «Klassisch» schon ein Stück offen, wird gefragt.
- Notenleser genauer: doppelt gelesene Akkorde (Bass bei «Feier»), falsche Vorzeichen durch Handschrift, Einklang nebeneinander, dazugeschriebene Noten. «Unsicher» richtet sich nach dem Bild statt nach der Wahrscheinlichkeit des Lesemodells: im Stück «Heute ist uns der Heiland geboren» noch 3 statt 43 Markierungen.
- «Klassisch»: Wortabstände bei langem Text auf einer Note, keine abgeschnittenen Zeilen (überlange Takte werden geteilt), Seitenbreite am Blattrand ziehbar und je Stück gespeichert.
- «Klassisch»: Atemzeichen, kleine und grosse Divisio (Knopf «’ ▾»), auch nach allen Satzzeichen auf einmal. Die Wiedergabe setzt nach Satzzeichen ab und hält Rezitationstöne nach der Zahl der Silben; beides einstellbar unter «Stimmen, Tempo».
- Notfall-Sicherung je Tab (Choral, Klassisch): Nach einem Absturz werden alle nicht gespeicherten Stände geschlossener Tabs angeboten.

## Build 511 (26.12.2026)
- **Wiedergabe der Orgel:** Lange gehaltene Töne (vor allem Bass, Tenor, Alt) verstummen nicht mehr nach 3 Sekunden. Bei mehreren Strophen klingt jede Strophe genau wie gedruckt, auch mit eigenen Akkordvorgaben (vorher wurde für die Wiedergabe neu harmonisiert).
- «Orgel – sanft»: F, Fis und G im Bass wurden nach einer Sekunde fast unhörbar; alle Töne sind jetzt ähnlich laut. Keine zufälligen Betonungen mehr.
- Mitlesen: Vom Liedtext wird nur die Zeile der gespielten Strophe rot, beim Kehrvers die ausgeschriebene. Gehaltene Unterstimmen bleiben markiert, solange sie klingen.
- Fehlt eine Klangdatei (schlechtes Netz), klingt der umgestimmte Nachbarton, mit Hinweis in der Statuszeile. Eigene Klangerzeugung statt jener von abcjs, auch für Choral und «Klassisch».

## Build 510 (26.12.2026)
- Strophen, «Text untereinander» mit Kurzform: In der ersten Textzeile steht der ganze Kehrvers mit Noten, darunter je Strophe nur «℟. In cordis.» (Choral, Orgel). Bestehende Stücke werden beim Öffnen umgestellt. Die Wiedergabe spielt den Kehrvers nach jeder Strophe.
- Strophennummern stehen am Anfang jeder weiteren Notenzeile (Choral, Orgel, PDF); im Assistenten abschaltbar, standardmässig an.
- «Eigene Noten», fortlaufend: Doppelstrich zwischen «℟. In cordis.» und der nächsten Strophe, auch in bestehenden Stücken.
- Notizen: überall im Notenbereich greifbar (Maus und Finger), ein Klick darauf setzt nie eine Neume; Verschieben lässt sich rückgängig machen. Neues Schreibfeld (Doppelklick) mit Zeilenumbrüchen, Schriftgrösse, fett/kursiv/unterstrichen, Farbe und Ausrichtung, auch für einzelne Wörter – im Choral und in der Orgel.
- Dialoge schliessen sich nicht mehr, wenn man beim Markieren von Text ausserhalb loslässt.

## Build 509 (26.12.2026)
- Strophen: Die Kurzform des Kehrverses («℟. In cordis.») steht hinter dem Doppelstrich, im Choral und in der Orgelfassung; bestehende Stücke werden beim Öffnen angepasst.
- «Eigene Noten je Strophe»: Die Strophen folgen fortlaufend aufeinander; neuer Schalter im Assistenten «Jede Strophe auf neuer Zeile beginnen» (standardmässig aus). Zeilenumbrüche der Vorlage werden nicht mehr in jede Strophe übernommen; beim Wechsel zurück auf «Text untereinander» kommen sie wieder.
- Orgel: Schliesst das Stück mit der Kurzform des Kehrverses, gilt der Schlusston des Kehrverses (vorher der letzten Strophe).

## Build 508 (26.12.2026)
- **Notenleser überspielt keine offenen Tabs mehr** (Meldung Matthias): «In Notator übernehmen» öffnet immer einen neuen Tab, nur dieser holt das Blatt ab. Ein Tab, in dem schon ein Stück offen ist, nimmt nie von selbst ein Blatt an, sondern fragt.

## Build 507 (26.12.2026)
- Strophen-Assistent: verschluckte Vokale (Elision, z.B. «ante oríginem», «Patre et»). Schreibweise «ant(e)»: der Vokal steht kursiv unter der nächsten Note und braucht keine eigene. Mit eigener Note gedruckte (Liber Usualis, GregoBase) erkennt der Assistent, die Note entfällt beim Übernehmen. Bei überzähligen Silben schlägt er passende Stellen zum Antippen vor.

## Build 506 (26.12.2026)
- Bivirga, Trivirga, Bi- und Tristropha in der Schreibweise «jvv», «jsss» (GregoBase) klingen jetzt doppelt bzw. dreimal so lang; die Orgelfassung zeigt entsprechend Viertel bzw. punktierte Viertel (bisher nur eine Achtel).
- Wiedergabe im Choral: die gespielte Note wird rot markiert, das Blatt scrollt mit (bisher nur in Orgel und Klassisch).

## Build 505 (26.12.2026)
- Notenleser, zweites Protokoll ausgewertet: doppelt gelesene Akkorde, falsche Notenwerte (Achtel, Halbe) im Satz ohne Hälse, einzelne falsche Töne und Vorzeichen, erfundene Wiederholungszeichen und von Hand dazugeschriebene Einzelnoten werden am Bild berichtigt; Taktstriche an verschiedenen Stellen verschieben den Bass nicht mehr; überschriebene Rezitationstöne werden erkannt.
- Notenleser und «PDF lesen»: Lesen läuft weiter, wenn der Tab im Hintergrund ist. Protokoll enthält neu die Rohlesung vor den Korrekturen.

## Build 504 (26.12.2026)
- Orgel: Eine Akkordänderung von Hand wirkt nur noch an ihrer Stelle; alle anderen Akkorde bleiben, wie sie der Satz ohne Vorgaben ergibt. Direkt daneben kann höchstens die Lage oder ein Vorhalt ausweichen. In Stücken mit eigenen Akkorden gehen früher mitgeänderte Akkorde auf die Automatik zurück.

## Build 503 (26.12.2026)
- Psalmton-Assistent: von Hand gesetzte Kopffelder (Titel, Untertitel, Annotation, Kommentar, Drop Cap, Schlüssel) bleiben beim Übernehmen; nur leere oder vom Assistenten selbst gesetzte Felder werden gefüllt. Der Titel steht schon im Dialog; wer ihn dort ändert, ändert ihn auch im Stück. «Noten ersetzen» behält die Kopffelder ebenfalls.

## Build 502 (26.12.2026)
- Orgel, Akkordmenü: neue Zeile «Art» – Dreiklang, Septakkord (C⁷, g-Moll⁷), Quartvorhalt und «C⁷ über F» (Septakkord ohne Terz über dem liegenden Basston des nächsten Akkords, wie in der NOH). Gilt für den angezeigten Akkord, wandert beim Transponieren mit.

## Build 501 (26.12.2026)
- Strophen-Assistent: Kehrvers wählbar (Beginn aus der Vorlage, am ℟ automatisch erkannt) – bei jeder Strophe ganz ausgeschrieben oder nur einmal ganz und danach als Kurzform am Ende jeder Strophe («℟. In cordis.»); gilt für «Text untereinander», «eigene Noten» und die Orgelfassung.
- Die 1. Strophe steht vollständig im Dialog und lässt sich dort ändern. Wörter, die auch in der 1. Strophe vorkommen, werden in allen Strophen gleich getrennt («ad-o-ré-mus»).

## Build 500 (26.12.2026)
- Orgel, Modus V/VI (Finalis F) ohne h in der Melodie: Vorzeichnung mit b, also nach D transponiert 2♯ (D-Dur) statt 3♯ mit überall aufgelöstem gis (Gloria VIII).
- Orgel, Modus V/VI: Teilabschnitte, die auf dem 5. Ton über der Finalis enden, schliessen auf dem Akkord dieses Tons (in D: A-Dur) statt auf dem Finalis-Akkord; danach beginnt es bevorzugt wieder mit dem Finalis-Akkord. Eigene Akkordvorgaben bleiben.

## Build 499 (26.12.2026)
- Episema auf beliebig vielen Noten einer Neume (N1, N2 … wie bei Mora), im Notenfenster und in der Werkzeugleiste.
- Climacus bleibt nach dem Bearbeiten ein Climacus (Virga mit Rauten) statt Virga + Clivis; ebenso Pes subpunctis und Puncta inclinata aus eingelesenen Stücken. Iktus wirkt jetzt bei allen Neumen (fiel u. a. bei Climacus und Scandicus weg).
- Zeilen- und Seitenumbruch: Beschriftungen vor einer Silbe (ij., iij., Ps., Ant., ℣. …) gehen in der Orgelfassung mit auf die neue Zeile; im Choral setzt «Zeilenumbruch davor» den Umbruch vor die Beschriftung.

## Build 498 (26.12.2026)
- Start bei langsamem Laden behoben: Kam die Seite stockend an (Tablet, Link aus dem Terminplan), blieb der leere Editor in der Bearbeitungsansicht stehen und der Link wurde ignoriert (keine Drive-/GregoBase-Suche, geteilte Links ebenso). Die Startroutine wartet jetzt, bis alles geladen ist.

## Build 497 (25.12.2026)
- Notenleser, Fehler aus dem ersten Protokoll behoben: Rezitationstöne (Kasten |▭|) kommen mit dem richtigen Ton aus dem Bild; ausgelassene Noten werden nach den Notenköpfen ergänzt und orange markiert; erfundene Noten in leeren Strecken, Bögen ohne Ende und einzelne falsche Oktavschlüssel fallen weg.
- Liedtext: grosse Zier-Initialen («H|EUTE») werden mitgelesen und richtig auf die Noten verteilt.

## Build 496 (25.12.2026)
- Notenleser rund dreimal schneller auf dem Prozessor (gemessen), dazu Lesen mit der Grafikkarte, wo möglich; Download 82 statt 160 MB, Modelle aus eigener Ablage (Branch `modelle`). Fortschritt mit Restzeit. Unsichere Noten kommen aus der Wahrscheinlichkeit des Lesemodells statt aus zwei Lesungen; erfundene Systeme (Titel, Handschrift) fallen weg.
- Übernahme: Der Hauptknopf übernimmt alle Seiten (bisher nur die angezeigte). Doppelgriffe mit Dreiklängen und einzelnen Zweitstimmen werden sauber auf Ober- und Unterstimme verteilt; Seiten mit anderer Besetzung behalten ihr System.
- Liedtext: API-Key lässt sich im Dialog eingeben und ändern; ein ungültiger Key oder ein Netzfehler bricht nicht mehr ab, gelesene Seiten bleiben («Weiter»).
- «🩺 Protokoll» (Klassisch, Datei-Menü): Leseläufe, Übernahme, Liedtext, Fehler; liegt als `Notator-Protokoll.json` im Notator-Ordner. Lange Titel passen aufs Blatt.

## Build 495 (24.12.2026)
- «Klassisch», Liedtext vom Blatt lesen: Nach «In Notator übernehmen» bietet Notator «📝 Liedtext lesen …» an (später: Datei-Menü oder Textfenster). Notator schneidet die Textzeilen aus dem Blatt, die KI schreibt sie ab (gleicher Zugang und gleiche Kostengrenze wie «PDF lesen»), die Silben werden nach ihrer Lage auf die Noten verteilt – mit Strophen, Rezitationstönen und Überschriften («Antiphon»). Rückgängig mit ↩.
- Notenleser: gibt Seitenbild und Lage der Noten weiter (nur auf dem Gerät, höchstens 30 Tage).

## Build 494 (24.12.2026)
- «Klassisch», Textspuren: Jede Stimme und jede Strophe kann eigenen Text haben, mit wählbarer Lage (über/unter dem oberen System, Mitte, über/unter dem unteren). Wählbar im Textfenster (mit den Anordnungen «Ein Text für alle» und «Jede Stimme eigener Text»), im Notenfenster («Lage ▾») oder durch Ziehen der Textzeile. Klick auf eine Silbe öffnet sie zum Ändern.
- Mehrere Wörter auf einer Note (Rezitation) in eckigen Klammern: «[aus der Jungfrau Maria geboren] wer-den». Trennstriche und Haltelinien unter Melismen; kursiv je Spur; Hinweise auch unter der Note. MusicXML mit Lage und Kursiv.

## Build 493 (24.12.2026)
- Notenleser (`klassisch-test/`): liest alle Seiten eines PDFs (Grenze von 6 Seiten entfernt); wechselt die Besetzung auf der Seite (einstimmige Antiphon, mehrstimmiger Vers), stehen Ober- und Untersystem jetzt übereinander statt hintereinander; oben und unten verschieden gelesene Taktstriche verschieben die Stimmen nicht mehr.
- «Klassisch», MusicXML: Doppelgriffe mit einzelnen Noten als zweiter Stimme werden in Ober- und Unterstimme getrennt.

## Build 492 (24.12.2026)
- «Klassisch»: Leertaste (Wiedergabe) und Tab (nächste Stimme) wirken auch direkt nach einem Klick auf einen Knopf; Wiedergabe endet mit der letzten Note; Notator-Datei in einem anderen Drive-Ordner trägt die richtige Einordnung.

## Build 491 (24.12.2026)
- **Neuer Reiter «Klassisch»** für Stücke in moderner Notation, 1–4 Stimmen auf höchstens zwei Systemen (`src/js/4-klassisch/`): Noten per Klick oder Taste setzen, Klick auf eine Note öffnet das Notenfenster, Ziehen ändert die Tonhöhe, Einfügemarke, Bereich kopieren, rückgängig. Triolen, Bögen, Fermate, Wiederholung, Abschnitte, Takte neu einteilen, Transponieren, mehrere Strophen, «Text zuerst».
- Wiedergabe mit Mitlesen, ab Stelle, Anfangstöne; Tempo je Stück, Stimmen einzeln stumm. PDF, Teilen, Bibliothek (Filter «Notation»), Mappe, MusicXML lesen und schreiben.
- Notenleser (`klassisch-test/`): «In Notator übernehmen» gibt das gelesene Blatt weiter; unsichere Noten sind orange, «⚠» springt von Stelle zu Stelle.
- Choral, Fehlerbehebung: Bearbeitete Note war nach einem Custos im Text (Antiphon nach jedem Psalmvers) oder einem Schlüsselwechsel falsch markiert. Test `tests/markierung.test.js`.
- Kopfzeile am Handy: drei Reiter ohne Bildzeichen und Namenszug.

## Testseite «Klassisch» (24.12.2026, kein Build)
- `klassisch-test/`: prüft, ob PC und Tablet gedruckte Noten in moderner Notation selbst lesen können (homr im Browser). Nicht mit der App verlinkt. Hintergrund: `docs/WISSEN.md` 4c.

## Build 490 (23.12.2026)
- Orgel, Begleitsatz: Auf dem Rezitationston (ab 5 gleichen Tönen) bleibt der Akkord liegen, statt alle 2–4 Achtel neu anzusetzen. Vor dem Halbversschluss wechselt er auf dem letzten Akzent (Dó-mi-nus) bzw. eine Silbe davor (tu-ó-rum). Psalmtöne mit Modusangabe: passende Akkorde je Ton, Schluss auf dem Finalis-Akkord, wenn der Schlusston darin liegt (1 f → d-Moll statt F-Dur). Stücke ohne Rezitation unverändert. Regeln und Quelle: `docs/begleitsatz-regelwerk.md`, Abschnitt 11.

## Build 489 (23.12.2026)
- «PDF lesen» ohne eigenen API-Key: Testpersonen melden sich mit Google an, der Aufruf läuft über einen eigenen Proxy (Cloudflare Worker `notator-ki-proxy`). Grenzen: CHF 20 je Person und Monat, CHF 40 über alle. Verbrauch und Rest stehen bei «PDF lesen». Ein eigener Key geht weiterhin vor. **Der Worker muss noch eingerichtet werden** (`docs/ki-proxy.md`); bis dahin sieht alles aus wie bisher.

## Build 488 (23.12.2026)
- Notator für andere, Schutz: Stücke, die jemand anderem gehören, werden nie überschrieben, umbenannt, umsortiert oder gelöscht. «Speichern» legt eine eigene Kopie mit Herkunftsvermerk an. In der Bibliothek stehen sie mit «🔒 von …». Für eigene Stücke ändert sich nichts.
- Eigener Ordner: Neue Stücke, Mappen und PDFs anderer Personen landen in einem Ordner «Notator» in deren Drive (bei Matthias weiterhin «Liturgie › Notator»).
- Speichern-Menü: «🕘 Frühere Fassungen …» holt ältere Fassungen aus Google Drive zurück.
- Gleichzeitiges Speichern und Abgleichen legt nicht mehr zwei Dateien an. Test `tests/eigene-ablage.test.js`.

## Build 487 (22.12.2026)
- Kopfzeile auf sehr schmalen Handys (bis 380 px) schlanker: mit «Installieren» ragte das Menü ⋮ bei 320 px je nach Schrift aus dem Bild (GitHub-Prüfung).

## Build 486 (22.12.2026)
- Kopfzeile: Der Netzstatus lag auf dem Handy unter «Orgel». Auf dem Handy jetzt nur noch als Zeichen (grüner Punkt / rotes ✕, tippen für Details); «Installieren» dort ebenfalls nur als Symbol. Rechte Spalte wird nie schmaler als ihr Inhalt (behebt dieselbe Überlappung auf dem Tablet mit «Installieren»). «Online» ist wieder grün (war braun). Test `tests/kopfzeile.test.js`.

## Build 485 (22.12.2026)
- Tablet: Start wie auf dem Handy in «Ansehen» (Choral und Orgel, nur Noten); aus der Bibliothek geöffnete Stücke ebenso, leerer Start zeigt die Bibliothek, «Neues Stück» öffnet mit Werkzeugleiste. Bisher galt der PC-Start («Details» bzw. letzter Modus). PC und Handy unverändert. Test `tests/tablet-start.test.js`.

## Build 484 (21.12.2026)
- Orgel, Tonart: Die Vorzeichnung kam nur aus dem Schlüssel. Stücke, die das b vor jede Note setzen statt in den Schlüssel (Credo III: alle 33 h als b), wurden lydisch statt ionisch gelesen – Credo III nach D: 3♯ mit lauter aufgelösten gis statt D-Dur (2♯). Jetzt entscheidet die Melodie bei klarer Mehrheit (b mind. 3-mal und mehr als doppelt so oft wie h, bzw. umgekehrt); ein gelegentliches b ändert den Modus nicht.

## Build 483 (21.12.2026)
- GregoBase-Suche: Eine Nummer im Feld «erneut suchen» (z. B. «518») wird jetzt als GregoBase-ID geladen (vorher nur im ersten Eingabefeld; sonst still «Keine Ergebnisse», weil die Suche die Indexseite nach dem ersten Buchstaben wählt). Buchnummern («SR 518», «KG …»), Nummerierung und Zeichen vorne werden vor der Suche entfernt; Links im neuen Format (gregobase.net/chant/<id>) gelten als ID.
- Baut GregoBase die Seiten um (keine Stück-Links im Index), kommt eine deutliche Meldung statt «Keine Ergebnisse».
- Tests: `tests/gregobase-suche.test.js` (ohne Netz, in «Tests») und `tests/gregobase-live.test.js` (echter Dienst über den Proxy, eigene GitHub-Prüfung «GregoBase live», täglich und bei jedem Push).

## Build 482 (21.12.2026)
- Link `#drive=ID&song=Name` (aus dem Schola-Planer): Dateiname kommt jetzt aus Drive statt aus `song=`. Vorher wurde die Drive-Datei beim Speichern in den Registernamen umbenannt («Messe XVII.notator» für Kyrie, Sanctus, Agnus).

## Build 481 (19.12.2026)
- Öffnen: Nach einem Stück mit mehreren Abschnitten blieb ein weiteres Stück mit mehreren Abschnitten leer, beim nächsten Öffnen kam «Drive-Ladefehler: Cannot read properties of null (reading 'parentElement')» (Meldung «Timete Dominum + Alleluja»). Die Zeichenfläche wurde mit den Abschnitts-Boxen des alten Stücks entfernt. Test `tests/abschnitte-laden.test.js`.
- Hinweis «Neue Version verfügbar» funktionierte seit Build 473 nicht (Suchmuster beim Build-Nummer-Erhöhen verdorben).

## Build 480 (19.12.2026)
- Orgel: Die letzte Zeile eines Abschnitts wird nicht mehr gestreckt (abcjs zog sie auf volle Breite, sobald sie zu 66 % gefüllt war; Meldung «Ecce virgo»). `%%stretchlast false` im Kopf jedes Abschnitts.

## Build 479 (19.12.2026)
- Orgel: Zeilen vor einem festen Zeilenumbruch (z. B. letzte Zeile der Antiphon vor dem Psalm) wurden je nach Seitenbreite gestreckt. Der Platzhalter am Zeilenende war nur geschätzt; jetzt misst Notator nach dem Zeichnen den Notenabstand und stellt den Platzhalter nach (bis 4 Durchgänge, Ziel ±3 % des normalen Abstands).

## Build 478 (19.12.2026)
- Orgel: Beschriftung wie «Ps.», «Vs.», «℣.» ohne Noten direkt nach einem Doppelstrich steht wieder vor der ersten Silbe danach («Ps. Cæ-li»), nicht als eigener Textblock vor dem Zeilenumbruch. Längerer Text ohne Noten («℟. Roráte.», «Dóminus.») bleibt eigener Block (Build 464).

## Build 477 (18.12.2026)
- Psalmton-Assistent: «Antiphon nach jedem Vers» – nach jedem Vers (und dem Gloria Patri) Anfangswort der Antiphon mit Custos auf ihrem Anfangston, wie im Graduale («… Ja-cob. ‖ Dóminus.»). Wort und Ton werden aus der Antiphon vorgeschlagen (aktiver Abschnitt mit Noten, sonst der vorherige) und lassen sich ändern; anderer Schlüssel der Antiphon wird umgerechnet.

## Build 476 (17.12.2026)
- Psalmton-Assistent: neue Art «Introitus / Communio» mit den Introitus-Psalmtönen 1–8 (jgabc, gemeinfrei) – jeder Vers mit Initium, 2. Vershälfte mit eigener Intonation, Gloria Patri in Introitus-Form. Vorschau der ersten zwei Verse direkt im Dialog (zeichnet bei jeder Änderung neu). Häkchen heisst jetzt «Initium in jedem Vers (Canticum; Antiphon nach jedem Vers)». Test `tests/psalmton.test.js` (auch in der GitHub-Prüfung).

## Build 475 (17.12.2026)
- Neuer Abschnitt: Das Notenbild wurde winzig (PC) bzw. sprang in der Breite (Handy). Alle Abschnitte werden jetzt mit derselben Zeilenbreite gesetzt wie ein einzelnes Stück (Bildschirm und PDF); in der Seitenansicht liegen die Abschnittsrahmen im Blattrand, damit das Notenbild nicht schmaler wird.

## Build 474 (15.12.2026)
- GregoBase-Suche fand nichts mehr: GregoBase ist auf gregobase.net umgezogen, die Trefferliste verlinkt jetzt «/chant/1234» statt «chant.php?id=1234». Beide Formate werden gelesen; Links «↗ GregoBase» zeigen auf gregobase.net. Suche gleicht j/i und æ/ae an («alleluja» findet «Alleluia»), bei I/J werden beide Buchstabenseiten gelesen.

## Build 473 (15.12.2026)
- Notenfenster (Handy): Mora, Iktus, Episem, Vorzeichen und Modifier waren seit Build 450/451 nur durch Scrollen im Fenster erreichbar (unter der festen Knopfleiste). Fenster kompakter (Umbrüche in einer Zeile, Einfügen + Trennstrich in einer Zeile, «＋ per Klick» neben «Töne», kurze Knöpfe), höchstens 50 % statt 42 % Höhe – bei 412 und 360 px alles ohne Scrollen sichtbar.
- GABC-Reiter: Feld direkt bearbeitbar (war schreibgeschützt); bei Änderung «✓ Übernehmen» (neu einlesen, rückgängig möglich) / «↺ Verwerfen».

## Build 472 (09.12.2026)

- Orgel, Akkord per Klick: Zwei Vorschläge mit gleichem Grundton (z. B. G-Dur und g-Moll) lassen sich wieder unterscheiden – g-Moll wählen ergab vorher weiter G-Dur, und im Menü waren beide aktiv.

## Build 470 (07.12.2026)

- Orgel auf dem Handy: Werkzeugleiste bricht um, statt rechts aus dem Bild zu laufen (Oktave, Pedal, ♭, Akkorde). Abschnitts- und Grundton-Auswahl in voller Breite, «→ alle Abschnitte» und Oktave in einer Zeile, Notiz und Exportieren nebeneinander, Breite zuletzt; Knöpfe mindestens 34 px hoch.

## Build 469 (07.12.2026)

- Von Hand gesetzte oder geänderte silbenlose Neumen hinter einer eingelesenen Silbe werden wieder zur Silbe gezählt («le(f_e/f/gwhg)» statt «le(f_e)(f)(gwhg)»). Vorher bekam jede eine eigene Notengruppe mit grossem Abstand (Punctum + Torculus mit Quilisma, Apostropha/Bistropha, Jubilus).

## Build 468 (06.12.2026)

- PDF lesen: Ab-Auf-Schritt ohne gedruckten Schrägbalken wird mit «/» getrennt – exsurge machte daraus sonst Porrectus/Torculus resupinus (z. B. «le(fefghg)» statt Clivis + Torculus). Noten vor dem ersten Text eines Systems hinter einem Trennstrich (Jubilus vor «℣. Osténde») bekommen keine Silbe mehr; vorher zog die erste Silbe sie an sich.
- Notensatz: Abstand «/» zwischen getrennten Neumen einer Silbe halbiert (0,25 statt 0,5 Linienabstände, wie im Druck).
- Abschnitte lassen sich mit ▲/▼ in der Kopfzeile verschieben (auch auf dem Handy; Ziehen ging nur mit der Maus).
- Messwerkzeuge: `tests/pdf-lesen/neumen-vergleich.js` (gezeichnete Neumen je Silbe, Soll gegen Lauf), `tests/pdf-lesen/soll-als-ki.js` (Soll-Text als gespeicherte KI-Antwort); `run-neu-playwright.js --set NAME=ZAHL`, `--dump DIR`.

## Build 467 (06.12.2026)

- Orgel am PC (Seitenansicht) wie im Choral: Blatt = Seitenbreite × Anzeigegrösse. Der Grössenregler wirkt jetzt auch bei einer Seitenbreite breiter als das Fenster (vorher wurde das Blatt immer aufs Fenster eingepasst). «an Breite anpassen» gibt es nur noch auf dem Handy; ein Blatt breiter als das Fenster lässt sich seitwärts scrollen statt abgeschnitten zu werden.

## Build 465 (06.12.2026)

- Orgel: Silbe mit Strophennummer («1. Ne», «2. Pec-») hat wieder einen normalen Abstand zur Folgesilbe (vorher «1. Nei- ra-», «2. Pec-ca-»).

## Build 464 (06.12.2026)

- «Text zuerst»: Beim Einfügen vor dem Ende (Einfügemarke oder getippte Stelle zwischen Neumen) wird nicht mehr die nächste Silbe aus dem Text gesetzt; die Neume kommt ohne Silbe (Silbe direkt darunter eingeben), eine selbst getippte Silbe gilt. Am Ende wie bisher.
- Orgel: «Text ohne Noten» direkt nach einem Trennstrich («℟. Roráte.» nach dem Doppelstrich) steht wie im Choral als eigener Text an dieser Stelle, statt vor der ersten Silbe des nächsten Abschnitts («℟. Roráte. 1. Ne»).

## Build 463 (06.12.2026)

- Orgel: Strophennummern («2. Mens», «3. E») linksbündig untereinander wie im Choral.
- Orgel: gabc-Kursivzeichen «_» erscheinen nicht mehr als Text («_é_-_minus_»).

## Build 462 (06.12.2026)

- GABC-Reiter: Textfeld nutzt die ganze Fensterhöhe (PC und Handy).
- Kursiv nur in einem Teil einer Silbe («é-m<i>i</i>nus», GregoBase) wird nicht mehr aufs ganze Wort übertragen.

## Neu in Build 298–461 (Auszug)

- **Google-Anmeldung stört nicht mehr (460/461):** Die automatische Erneuerung per Klick öffnet kein Google-Fenster mehr, solange Choral-Noten im «Ansehen»-Modus, die Orgelnoten oder die Wiedergabe angezeigt werden/laufen; beim Bearbeiten darf sie laden. Erneuerung 15 statt 10 Minuten vor Ablauf. Drive-Knöpfe melden bei Bedarf weiterhin selbst an. (Gleiche Idee wie Gesangs-App v2.63.0 / Band-Trainer v1.18.0.)
- **PDF lesen (459):** Zwei kurze Systeme nebeneinander (je mit eigener Initiale, z. B. «Hagios | Sanctus» bei Popule meus) werden beide gelesen; vorher fehlte das rechte. Der Bundsteg-Schatten am Rand der rechten Seite gilt nicht mehr als Initiale.

- **GABC-Export (458):** Trennstriche und Zeilenumbrüche werden beim Speichern gleich gesetzt wie beim nächsten Speichern (vorher wanderte bei 805 GregoBase-Stücken ein Leerzeichen; jetzt 17). Nebenbei: «be(ih)(::) c» zeigte ein falsches «be-».

- **GABC ohne Schlüssel (457):** Hinweis-Dialog, dass der bisherige Schlüssel bleibt (vorher stillschweigend). **GregoBase-Stichprobe** (324 Stücke, `tests/gregobase-stichprobe.test.js`) läuft bei jedem Push.

- **NOH abgesichert (456):** Content-Security-Policy ohne Inline-Skripte; Daten in `noh/data.js`, Programm in `noh/app.js`, Knöpfe über `data-act` statt `onclick`. Test `tests/noh.test.js` (auch in der GitHub-Prüfung).

- **GABC/GregoBase (455):** Pes quassus (Oriscus aufwärts) bekam beim Speichern eine Zusatznote «i», sobald die Original-Schreibweise nicht mehr galt (z. B. nach Bearbeiten). Kapitälchen/Fett über eine Silbengrenze («I<sc>n(c!d)</sc>») schrieben ein «%» – beim nächsten Öffnen fehlte der Rest der Zeile. Silbe an einer Virgula («stel(`h>)la») ging verloren. ℣/℟ an einem Schlüsselwechsel und «<sp>R/</sp>» ohne Punkt erschienen wörtlich im Notenbild. «<c><i>Ps.</i></c>» machte das Folgewort kursiv. «†» am Trennstrich, Text an einem Custos («<i>Ant.</i>(f+)»), Klammern in `<alt>` und «\P» behoben; Strophae mit Liqueszenz («hs<s<s<») behalten ihre Schreibweise. Text vor ℟ auf einer Silbe mit Noten («vel ℟. Gustate») fehlte im Notenbild. GregoBase-Volltest Lauf 5: 95.7 % ohne Befund.

- **GABC/GregoBase (454):** Stücke mit Oriscus vor gleich hoher Note («joj») waren nach dem Import ganz leer (exsurge-Patch). Steht der Kopfschlüssel mit einer Note in derselben Klammer («Jam(c4d)»), wurde c3 angenommen – alle Tonhöhen falsch. Text vor ℣/℟ in derselben Gruppe fehlte im Notenbild; «* <i>ij.</i>» verlor die Kursivschrift; Silbe an einem Schlüsselwechsel («in(c4cd)guis») geht an die Note; rote TeX-Initiale («<v>\textcolor{red}{L}</v>») wird zum Buchstaben; TeX-Leerzeichen im Kommentar erschien im Bild. Voller GregoBase-Lauf: 79.6 → 83.4 % ohne Befund (vor diesen letzten Korrekturen). Begleitsatz: Kosten für Einzelachtel als Schalter `_clKEinzel` (Standard unverändert).

- **GregoBase-Volltest (453):** alle 20 502 GregoBase-Stücke durch Import, Export, Notenbild und Orgelfassung geschickt (`tools/gregobase-volltest.js`). Behoben: ℣ am Trennstrich stand als «<sp>V/</sp>» wörtlich im Notenbild (437 der ersten 4000 Stücke); «<clear>*» (sehr häufig) verlor den Stern; Bogenbefehle «[oll:1{1]» wurden zu Noten und Trennstrichen; Text an Zeilenumbruch/Custos («Lumen.(h+Z-)») und die erste Silbe bei «AL(c3d)» gingen verloren; Schlüsselwechsel im Wort zerriss das Wort, nach «(::c4)»/«(z0c2)» verschob sich die Notenzuordnung; GABC-Kommentare («% …») wurden Liedtext; TeX («<v>(</v>», «{\it …}», «\Vbar») stürzte ab oder erschien im Bild; Distropha mit Liqueszenz «(ii~)» brachte das Notenbild zum Absturz (exsurge-Patch); «*» am Trennstrich verdoppelte sich bei jedem Speichern.
- **PDF lesen (453):** blasse Systeme mit lückenhaften Linien werden über eine Kammsuche in den Lücken zwischen den Systemen gefunden (nur mit erkanntem Schlüssel): Conditor alme Notenzahl 38 → 62 %, Tonhöhen 52 → 92 %; Testset wieder mit «Surrexit/Ad cenam» (49 Fälle).
- **Orgel-Begleitsatz (453):** Kosten für Stimmüberschneidung, Antiparallelen (v. a. Aussenstimmen) und Griffe der rechten Hand über einer Oktave (Regelwerk 3.5/3.6). Über 1027 GregoBase-Stücke: Stimmüberschneidungen −81 %, Antioktavparallelen 320 → 15, Antiquintparallelen 63 → 9, Griffe rechts > Oktave 143 → 25. Prüfwerkzeug `tools/begleitsatz-korpus.js`.

- **Sicherheit (452):** Eintragsliste setzte Neumentyp, Tonhöhen und Trennstrich-Art aus geladenen Dateien/Links ungefiltert als HTML ein – jetzt escaped. CSP erlaubt Skripte nur noch von den genauen Bibliothekspfaden (pdf.js 3.11.174, jsPDF 2.5.1, abcjs 6.7.1, Google-Anmeldung `/gsi/`) statt ganzer CDN-Hosts (jsdelivr liefert beliebigen GitHub-Code aus). Neue Tests `tests/xss.test.js` (vergiftete Felder über `#n=`-Link, alle Menüs und Dialoge) und `tests/csp.test.js` (Bibliothekspfade, in der Action mit den echten CDNs).

- **Notenfenster (451, Meldung Matthias):** Handy: Fenster wieder oben angedockt (unten verdeckte es die PDF-Vorschau), Grösse 42 %, Neume wird darunter gerollt. Episem-Position jetzt auch bei Podatus, Clivis, Pes quassus («auf N1/N2»), Vorwahl je Neumentyp auch in der Werkzeugleiste.
- **Notenfenster (450, Meldung Matthias):** Klick auf eine Neume öffnete nach einem Eintrag mit vielen Tönen eine Neume weiter rechts – Zuordnung zählt jetzt die Notengruppen je Eintrag. Auf dem Handy dockt das Fenster unten an (max. 42 % hoch, scrollt in sich, Knöpfe bleiben unten sichtbar) und der Notenbereich rollt die bearbeitete Neume darüber; Einfügen/Trennstrich/Töne per Klick stehen direkt unter «Neume».
- **Notenfenster (449, Meldung Matthias):** Neumentyp mit Bild auswählen (Raster mit Name und Tonzahl statt Namensliste); «Töne per Klick» nimmt nicht mehr Töne an, als der gewählte Neumentyp hat. «Text zuerst» und Doppel-«:» rechnen mit dem eingefügten statt dem letzten Eintrag.
- **Einfügen an beliebiger Stelle (448, Wunsch Matthias):** Einfügemarke im Notenfenster («⇤ davor» / «danach ⇥», rote Marke im Notenbild, Esc bzw. Menü «Einfügen» hebt sie auf) – Noten, Trennstriche, ij./Ps./℣, Zeilenumbruch landen dort statt am Ende; Tippen auf eine freie Stelle zwischen zwei Neumen setzt die Note dort ein; «Trennstrich danach» (, ; : ::) direkt im Notenfenster; «Töne per Klick» ergänzt Töne einer bestehenden Silbe, Neumentyp passt sich an. Fehler behoben: im Feld «Töne» ergänzte Töne gingen beim Speichern verloren, wenn der Neumentyp nicht passte.
- **Silbentrennung (447):** «qui-a», «saé-cu-la», «Is-ra-el», «ex-áu-di» (aber «Sur-ré-xit»), «Sic-ut», Vokale mit Zirkumflex – geprüft an rund 12 000 Wörtern aus Testset und GregoBase.
- **PDF lesen (446):** hoher Einzelkopf an der Linie wird nicht mehr in zwei Noten geteilt (Attende +25 %).
- **GABC (445):** «℣» nach «ij.» oder Satzzeichen am Trennstrich bleibt beim erneuten Import erhalten. Zweite Stichprobe (277 GregoBase-Dateien): keine Noten- oder Silbenverluste ausser TeX-Befehlen; Orgelfassung mit/ohne Begleitsatz und Notenbild für 150 Dateien ohne Fehler.
- **GABC (444, Stichprobe 150 GregoBase-Dateien):** Bivirga/Trivirga/Distropha («hvv», «gss») bekamen in exsurge für die Folgenote die Tonhöhe «g» und verschoben beim Export Noten auf Nachbarsilben; Neumenschrift nach «|» (St. Galler Neumen) und «[alt:…]» in Gruppen wurden als Noten gelesen; «<sp>V/</sp>.» am Trennstrich, «<alt>…</alt>()» und «( )» gingen verloren. Eintragsliste setzt Texte escaped ein.
- **GABC (443):** Silbe an einer reinen ♭-Gruppe («vé(ix)(i)runt», GregoBase) liess exsurge das ganze Wort verlieren – in Notenbild und Import (Notator-Patch); notenlose Silben im Wort («A()do()ré()mus.») werden zusammen exportiert. Neuer Test `tests/gabc-rundlauf.test.js` (63 Soll-Stücke stabil).
- **PDF lesen (442):** Hals eines ♭ wird nicht mehr als Zusatznote gelesen (Media vita +30 %, Inviolata +12 %, gesamt Notenzahl 75 → 77 %).
- **PDF lesen (441):** zerfallene Notenköpfe auch ohne Notenlinie dazwischen (gesprenkelter Druck), wenn fast quadratisch und im System (Salve mater «pe»).
- **PDF lesen (440):** «⚠ prüfen» auch, wenn eine Strophenzeile nicht auf die Noten ihres Systems passt (Silbenzahl ≠ Notenplätze).
- **PDF lesen (439):** Titel = Textanfang, wenn kein passender Titel gedruckt ist (Proprien: «Introitus», Anlass → Untertitel); «⚠ prüfen» direkt über dem eigenen System statt im Text des vorigen Systems (bei Strophen mitten in deren Zeilen).
- **PDF lesen (438, Meldung Matthias):** Notenköpfe auf einer Notenlinie, die beim Entfernen der Linie in Stücke zerfallen, werden wieder als Note erkannt (Salve mater «trans», «ter»); Doppelstrich zwischen Kehrvers und Strophenbeginn, damit der Strophen-Assistent die Vorlage ab «1.» erkennt.
- **PDF lesen (437, Meldung Matthias zu Salve mater):** Titel und Untertitel über dem ersten System werden gelesen; Strophennummern («1.», «2.» …) werden gesetzt; liest die KI Strophenzeilen als Hauptzeilen, wird einmal neu gelesen; ein System, dessen linker Teil blass ist, wird nach links ergänzt (Salve mater «O Ma-rí-a», Pueri «portantes» +33 % Notenzahl).
- **PDF lesen (436):** Mehrere Strophen untereinander unter demselben System werden gelesen und als weitere Strophen übernommen (Tota pulchra 5, Attende 4, Salve mater 5).
- **PDF lesen (435):** «⚠ prüfen» rot und fett über dem System statt blassbraun auf der Textzeile (auf dem Handy übersehen, Meldung Matthias). Runde 17: Te Deum blind 91 % Notenzahl, 100 % Silben.
- **PDF lesen (434, Runde 16):** Modus auch links neben dem ersten System ohne Initiale (Ubi caritas «VI»); Teile eines ♭ gelten nicht mehr als Mora-Punkt; zweiter KI-Aufruf auch bei deutlich zu kurzer Zeile. Drei weitere Orgelsätze (Jesu dulcis, Kyrie XII, Victimae paschali) werden richtig abgewiesen (9 Gegenproben). Runde 16 (Stabat Mater, Venite ad me, Pueri «portantes»): Notenzahl 63 %, Tonhöhen 93 %, Silben 90 %.
- **PDF lesen (433, Runde 15):** erste Note direkt hinter dem Schlüssel wird in schmalem Satz nicht mehr verworfen (Inviolata: 5 Systeme richtig); ein ♭ dort wird nicht zur Note; doppelt geschriebene Initiale («OOmnes») bereinigt. Runde 15 blind → nachher: Notenzahl 60 → 67 %, Gruppierung exakt 40 → 60 %. Offen: hohle Notenköpfe (wahlweise Noten, Pueri Hebraeorum), senkrechte Abschlussstriche am Systemende (Inviolata).
- **PDF lesen (432, Runde 14):** Schatten vom Buchrücken gilt nicht mehr als Initiale (falsche Stückgrenze bei Tota pulchra); der Hals der ♭-Vorzeichnung direkt nach dem Schlüssel ist kein Trennstrich; Divisio-minima-Grenze für unscharfe Kopien nachjustiert (seit Build 430 bei den Trennstrichen nur Verbesserungen). Orgelsatz «Regina caeli» (moderne Noten) richtig abgewiesen. Runde 14 blind → nachher: Notenzahl 85 → 100 %, Silben 81 → 96 %, Stückgrenzen 50 → 100 %.
- **PDF lesen (431, Runde 13):** Linienlücke in der Seitenmitte gilt nicht mehr als Doppelseite (Ave maris stella); blasse Systeme werden mit hellerer Schwelle nachgesucht und mit beiden Schwellen vermessen; kleine Initialen (Asperges «A», Tu es Petrus «T»); ein Strich im Linienabstand neben dem System wird nicht mehr als Notenlinie genommen (Asperges: Tonhöhen in System 4 waren 2–3 Stufen zu tief); Unterlängen der Textzeile über dem System sind keine Divisio minima. Runde 13 blind → nachher: Notenzahl 43 → 70 %, Silben 64 → 82 %.
- **PDF lesen (430, Meldungen Matthias + Runden 11/12):** «Ps.», «Vs.»/℣ und ℟ erscheinen im Ergebnis (kursiv bzw. V/., R/.), «Ps.» hinter dem Doppelstrich; beim Laden «als ein Stück» kein zweiter Schlüssel vor dem Gloria, wenn er gleich ist; über das Systemende getrennte Wörter bleiben ein Wort. «⚠ prüfen» zusätzlich bei Silben ohne Noten (erfasst jetzt 45 % der fehlerhaften Systeme). Kurze Systeme mitten in der Zeile, bis 8 Silben je Textgruppe, zerfallene Trennstriche in blassen Kopien, Custos ≠ Mora, gedrehter Randtext, falsch verteilte KI-Zeilen («N+»), Ersatzweg für blasse/gestrichelte/schräge Linien (Conditor alme: 0 → 6 von 8 Systemen). Runde 11 blind → nachher: Notenzahl 79 → 95 %, Silben 80 → 97 %; Runde 12: 52 → 64 %, Silben 65 → 78 %.
- **PDF lesen (429):** zweiter Durchgang: jede Seite wird mit drei Helligkeitsschwellen gelesen, je Note entscheidet die Mehrheit; graue (gerasterte) Notenköpfe werden ergänzt. Wo die Durchgänge abweichen, setzt Notator eine Notiz «⚠ prüfen» (nicht im PDF). Modus: die KI liefert die Angabe über der Initiale wörtlich («2.», «HYMN I.», «Intr. 2.»), Notator rechnet um. Lässt die KI eine Textzeile aus, wird die Seite einmal nachgelesen. Silben ohne Vokal («Ma-tré-m-que») werden zusammengefügt; ♭ nach dem Schlüssel des ganzen Stücks; Virga abgeschaltet (mehr falsche als richtige). Über 30 Fälle: Notenzahl 71 → 74 %, Gruppierung exakt 55 → 61 %, Silben 88 → 91 %, Modus 69 → 81–84 %.
- **PDF lesen (428):** Bei moderner Notation erschien statt der Meldung «Fehler: Cannot read properties of undefined» – der Dialog wurde ohne Knöpfe aufgerufen. Behoben (Dialoge ohne Knopfangabe bekommen «OK»); Meldungen einfacher formuliert.
- **PDF lesen (427):** Fotokopien moderner Noten (Benedictus, Christus vincit – Meldung Matthias) werden jetzt erkannt: die fünfte Linie wird direkt im Bild gesucht (relativ zur Deutlichkeit der eigenen Linien) und mit Mehrheit der Systeme entschieden; Meldung zusätzlich als Dialog, kein KI-Aufruf. «PDF lesen» öffnet nur noch die Zeile mit dem API-Feld; die Dateiauswahl startet erst mit «PDF wählen».
- **PDF lesen, Runde 10 (426):** Bei PDFs mit moderner Notation (Fünfliniensysteme) erklärt die Statuszeile jetzt, dass nur Quadratnotation gelesen wird (geprüft mit drei Blättern aus dem Drive, kein KI-Aufruf). Runde 10 blind: Neumentyp 94 %, Silben 95 %.
- **PDF lesen, Runde 9 (425):** Fehlende Silbentrennungen der KI («cre-ásti», «VExíl») werden mit der Notator-Silbentrennung ergänzt; hat die KI zwei Zeilen in eine geschrieben (Zierinitiale über zwei Systeme), wird der Text aufgeteilt; Seiten mit Fünfliniensystemen (moderne Noten) liefern «Keine Notensysteme» statt Unsinn. Über alle 31 Fälle: Gruppierung exakt 51 → 57 %, Silben 87 → 89 %.
- **PDF lesen, Runde 8 (424):** Noten auf Hilfslinien über dem System werden gelesen (eine lange Hilfslinie galt als Textzeile); Noten ab «l» zählen nur mit Hilfslinie (Handschrift über dem System). Runde 8 blind: Notenzahl 92 %, Tonhöhen 99 %, Neumentyp 95 %.
- **PDF lesen, Runde 7 (423):** Systeme bis 2.2-mal grösser als der typische Linienabstand werden gefunden (Campion druckt Antiphonen fast doppelt so gross wie Psalmvers und Gloria; bei Salve sancta Parens fehlte der ganze Introitus). Runde 7: Notenzahl 52 → 78 %, Tonhöhen/Stück 87 → 99 %.
- **PDF lesen, Runde 6 (422):** Auswertung misst jetzt den Neumentyp je Silbe (Torculus/Porrectus …). Silben ohne Noten werden bei der Zuordnung stärker bestraft – verrutschte Zuordnungen erzeugten falsche Neumentypen (Neumentyp 91 → 93 %, Gruppierung exakt 43 → 50 %). F-Schlüssel ab 1.5 statt 1.9 Notenkopfbreiten (Liber-Hymnen). KI trennt das erste Wort nach der Initiale («SE-dé-bit»).
- **API-Key merken (421):** Neben dem API-Feld von «PDF lesen» ein Häkchen «merken»: Der Key bleibt im Browser gespeichert (pro Gerät einmal eingeben); mit gespeichertem Key öffnet «PDF lesen» direkt die Dateiauswahl. Häkchen weg = Key gelöscht.
- **PDF lesen, Gegenprobe 5 (420):** blind mit Build 419 (Mittit ad Virginem, Graduale Viderunt, Verbum caro): Notenzahl 80 %, Tonhöhen 98 %, Gruppierung 95 %. Daraus: ♭ direkt nach dem Schlüssel wird erkannt (über alle 22 Fälle ♭ gefunden 74 → 88 %, 96 % richtig).
- **PDF lesen, Gegenprobe 4 (418/419):** ♭ nur noch auf der b-Stufe des Schlüssels (handschriftliche «B»/«Es» waren falsche ♭; Treffsicherheit 62–80 → 97–100 %). Strophennummern, ℣ und «Ps.» liefert die KI jetzt mit; sie belegen ihre Textgruppe und werden danach entfernt (vorher verschob sich die Silbenzuordnung). Text hinter dem letzten Doppelstrich (rote Hinweise) trägt keine Silbe; dünne Handschrift-Striche gelten nicht als Divisio minima. Erster Fall mit F-Schlüssel (Dominus dixit) richtig. Build 418 wurde nur lokal gemessen und ist in 419 enthalten.
- **PDF lesen, Gegenprobe 3 (417):** Rorate caeli, Adorate Deum, Ad te levavi. Feiner Druck: Schlüssel etwas hinter dem Linienanfang wird gefunden; senkrechte Scannerstreifen gelten nicht mehr als Initiale; kleinere Gloria-Systeme (69 %) zählen, wenn ein Schlüssel erkannt wird. Gegenprobe 3: Notenzahl 38 → 58 %, Tonhöhen/Stück 36 → 94 %, Stückgrenzen 0 → 100 %.
- **PDF lesen, Doppelseiten (416):** zweite Gegenprobe (Media vita, Signum magnum, Vox clara) fand drei Lücken der Systemsuche: Doppelseiten (zwei Spalten) werden jetzt geteilt und jede Spalte für sich gelesen, kleinere Systeme auf derselben Seite (Gloria Patri) und kurze Systeme werden gefunden. Gegenprobe 2: Notenzahl 11 → 68 %, Tonhöhen/Stück 43 → 98 %; altes Testset unverändert.
- **PDF lesen, Gegenprobe (415):** zwei neue Testseiten (Parce Domine, Tu es Petrus) ohne Einstellen gemessen; die Paar-Regel aus 412 hielt dort Iktus-Striche für Noten (43 Zusatznoten). Jetzt muss der Notenrest ungefähr quadratisch sein: Gegenprobe Notenzahl 30 → 60 %, Testset 63 %.
- **PDF lesen, ♭ und tiefe Noten (414):** ♭ wird geometrisch erkannt (Testset in der App: 89 % gefunden, 80 % richtig); tiefe Noten direkt nach dem Schlüssel werden nicht mehr als Schlüssel verworfen. Notenzahl je System richtig: 66 %.
- **PDF lesen, Virga (413):** Hals am rechten Notenrand, der frei endet, wird als Virga übernommen (Testset: 20 % gefunden, keine Fehlmeldung). Iktus und Episem per Geometrie verworfen (zu viele Fehlmeldungen); Neumenformen per KI wegen der Kostengrenze (max. 0.10 USD/Seite) nicht umgesetzt.
- **PDF lesen, Notenzahl und Mora (412):** abgetrennte zweite Note senkrechter Paare (Clivis/Pes) wird nicht mehr als «zu klein» verworfen; Mora-Punkte werden erkannt. Testset in der App: Notenzahl je System richtig 63 % (vorher 31 %), Mora-Punkte 77 % gefunden.
- **PDF lesen, Modus (411):** die kleine Angabe über der Initiale («VIII», «5», «1.», «R. br. VI») wird im selben KI-Aufruf gelesen und als Annotation übernommen. Steht der Modus woanders (z. B. «Intr. I» neben dem System), bleibt er leer.
- **PDF lesen (410):** neue Erkennung ist Standard, der alte Vision-Weg (GABC je System per KI, OMR-Korrektur) ist entfernt; Schalter entfällt. `170-greg-pdf-background.js` von 2426 auf 523 Zeilen.
- **PDF lesen, neue Erkennung (409, Schalter «Neue Erkennung (Test)» in der API-Key-Zeile):** Seite mit 300 dpi, Tonhöhen/Schlüssel/Trennstriche/Initialen geometrisch, Text per KI (ein Aufruf je Seite, Sonnet 5.5), Stückgrenzen an den Initialen, GregoBase-Angebot wie bisher. Ca. 6 s und 0.01 USD pro Seite. Ohne Schalter läuft der bisherige Weg. Neumenformen fehlen noch.
- **PDF lesen, Geometrie (408):** Übertragung des Prototyps nach JavaScript (`src/js/2-choral/172-pdf-geometrie.js`): Systeme, Tonhöhen, Schlüssel, Trennstriche, Initialen, Textgruppen, Zuordnung Text → Noten. Noch nicht an der Oberfläche; Ergebnis auf dem Testset identisch mit Python, ca. 1 s pro Seite.
- **Silbentrennung (403):** automatische Trennung (Psalmton-Assistent, Strophen, «Text zuerst») nach Solesmes-Konvention: «be-ne-dí-cta», «San-ctus», «ó-mni-um», «no-stra»; eigener Test.
- **Strophen: Note ohne Silbe (404):** «~» im Strophentext gilt auch mitten im Wort («memori~ále»: Silbe davor mit «-», Note bleibt leer); in der Vorschau eine Note antippen setzt/entfernt «~».
- **Strophen-Nummern (405):** Beim erneuten Bearbeiten (Text untereinander) bleiben die Nummern «2.», «3.» … erhalten, auch wenn die Vorlage selbst keine «1.» trägt.
- **Strophen (406):** Schalter «Strophen nummerieren» im Assistenten (Wahl wird in der Vorlage gemerkt, bleibt auch beim Wechsel «Text untereinander» ↔ «eigene Noten» erhalten); Noten ohne Silbe (`~`) überleben den Layoutwechsel (`vsSkip`, bleibt Strophen-Platz); Nummer wird im Textfeld nicht mehr als «_» angezeigt.
- **Handy-Kopfleiste (407):** Anzeigegrösse (🔍 %) und ⚙ Einstellungen (Bildschirm wach halten …) stehen jetzt neben dem Vollbild-Knopf statt im «⋯»-Menü der Wiedergabe; «Seiten» auf dem Handy nur als Symbol (Platz).
- **Mappe (402):** Übersicht und Hinzufügen in einem Fenster, Choral und Orgel getrennt mit eigenem PDF, Orgel standardmässig mit Begleitsatz.
- **Begleitsatz (300, 401):** freie Akkordwahl, b/h-Vorschlag, Vorgaben überstehen Transposition; Schlussformel nach NOH, Vorhalte/Septakkorde, Griffweite ohne Pedal, eigene Tests.
- **Sicherheit und Aufbau (399–400):** gemeinsamer Drive-Kern, Content-Security-Policy, Aufteilung in `src/`.
- **PC-Oberfläche (377–387):** Seitenansicht (A4-Blatt mittig, Breite an den Rändern ziehbar, je Stück gespeichert) für Choral und Orgel;
  Leisten nach Aufgaben gruppiert (Datei/Ansicht/Wiedergabe, Neume/Silbe/Zeichen/Trennung/Struktur), «Freitext» heisst «Notiz».
- **Dateien (353, 373, 378–381, 393):** Speichern unter (wie in Word: danach in der neuen Datei weiter), Zuordnung zur Bibliotheksdatei bleibt
  nach dem Neuladen, Dateinamen beim Export aus dem Namen der Notator-Datei; Öffnen mit Drive vorrangig und Suche im Drive.
- **Abschnitte (370, 375–376):** ausblendbar (nicht im PDF, nicht in der Orgel; Wiedergabe unverändert); Dateiname oben statt Abschnittstitel.
- **Strophen und Vorlagen (347–356, 388–397):** Text unter gleicher Melodie oder eigene Noten je Strophe, Kehrvers (℟) nach jeder Strophe,
  Erkennung von «1.»/«2.»; Gloria-Patri-Vorlagen (Introitus 1–8, Psalmton); Blockbearbeitung (markieren, duplizieren, verschieben, löschen).
- **Psalmton-Assistent (365, 372, 374):** Schlüsselwahl, Text je Abschnitt, Ziel wählbar, Erklärung der Zeichen.
- **Eingabe (313–321, 371):** Bearbeitungsfenster direkt an der Note, Werkzeugleiste über dem Notenblatt, «Text zuerst, Noten danach»,
  Mora (Taste M), Vorzeichen vor einer bestimmten Note; Iktus/Episema/Modifier gelten nur für die eben gesetzte Neume.
- **Handy (298–308, 328–335, 352, 366–369, 385):** Werkzeugleiste über den Noten, Zwei-Finger-Zoom, Neume per Tippen setzen, Grundgrösse
  halbiert, Original-PDF als Blatt unten, Orgel standardmässig 950 px eingepasst; zwei Endlosschleifen (Tab-Absturz) behoben.
- **Orgel (301–312, 344–345, 386, 398):** Menü einklappbar, Beschriftungen unter Trennstrichen (V/., ij., Ps. …) richtig platziert,
  Breite frei wählbar; PDF ohne kurzes Vergrössern der Anzeige.
- **Bibliothek (324–327, 340):** Kirchenjahr-/Gattungsfilter mit automatischer Einordnung; gelöschte Drive-Dateien ausgeblendet und beim Öffnen gewarnt.
- **Übriges:** PDF lesen – erkannte Teile als ein Stück laden (364); Schlüssel wechseln mit «Melodie beibehalten» (365);
  Speichern/Export werden quittiert, Fehler nicht mehr stumm (346); GregoBase-Suche auch bei abweichendem Titel (382).

## Laufende Arbeit

- **PDF lesen neu (Prototyp ausserhalb der App, seit 16.11.2026 in `main`):** Testset mit Soll-GABC (`tests/pdf-lesen/`, Scans nur lokal),
  Tonhöhen geometrisch, Text per KI je Seite (Sonnet 5.5, 89 % Silben); Plan und Messungen in `docs/pdf-lesen-plan.md`. Nächster Schritt: Einbau in Notator.

## Neu in Build 286–297

- **286** Abschnitte einzeln abspielen; Orgel-Einstellungen (Grundton, Oktave, Titel, Kopfzeile) je Abschnitt; Auswahl bei mehreren GregoBase-Links.
- **287** Orgel-Zeilenumbrüche: aus dem Choral (⏎) übernommen, per Klick setzen/entfernen.
- **288–289** Abstand vor Folgeabschnitt mit Titel; Note vor Quilisma/Episem als Viertel notiert.
- **290–291** Leisten aufgeräumt (Datei-Aktionen links, ⋮-Menü, Exportieren-Menü, API-Key-Zeile bei «PDF lesen», Handy-⋯-Menü).
- **292–293** Import/Öffnen ersetzt alle Abschnitte (Rückfrage, leerer Abschnitt = einfügen).
- **294** Link zur Notenbibliothek im Kopf.
- **295** Schutz vor Datenverlust (Rückfrage, Warnung beim Schliessen, Wiederherstellung aus localStorage), Orgel rückgängig/wiederholen, Strg+Z/Y/S; alter GABC-Tab entfernt.
- **296** Grundton für alle Abschnitte; Mappe mit Seitenzahlen + Inhaltsverzeichnis; NOH-Verknüpfung je Stück (📚 NOH ▾); Anfangston (♩); Psalmton-Assistent (Tondaten aus jgabc, gemeinfrei).
- **297** Vorschläge nach Kirchenjahr (heutiger Kalender für die eigene Bibliothek, Kalender 1962 für die Notenbibliothek).

## Neu in Build 227–237

- **227 Wiedergabe**, **228 PWA**, **229 MusicXML**, **230 Aufräumen** (siehe Git-Log).
- **231 Anzeigegrösse (🔍)** für Choral/Orgel, nur Bildschirm.
- **232 PDF speichern:** Ziel Gerät (Speicherdialog mit Standardordner, wo
  der Browser es kann) oder Google Drive (Standard Notator › PDF, änderbar).
- **233** Bibliothek/Öffnen/Song importieren in der oberen Leiste.
- **234 Begleitsatz:** Akkordvorgaben an Silbenanker gebunden (überstehen
  Einfügen/Löschen anderer Silben; alte Vorgaben werden migriert), Lage
  Grundstellung/Sextakkord wählbar, Pedal als eigenes System zuschaltbar
  (auch im MusicXML).
- **235 Bibliothek ordnen:** Kirchenjahr, Gattung, freie Tags (state.meta +
  Drive-appProperties), Suche (Titel, Textanfang, Tags; ohne Akzente) und Filter.
- **236 Gottesdienst-Mappe:** Stücke aus der Bibliothek, Fassung je Stück
  (Choral / Orgel / Orgel + Begleitsatz), Reihenfolge, Deckblatt mit Inhalt,
  jedes Stück auf neuer Seite; speicherbar (lokal + Drive Notator › Mappen).
  PDF-Bilder jetzt komprimiert (vorher mehrere MB je Seite).
- **237 Teilen:** Notator-Link mit eingebettetem Stück (#n=…, deflate +
  base64url; öffnet beim Empfänger die Ansicht, Choral oder Orgel) oder nur
  PDF (Senden über das Teilen-Menü des Geräts, Download oder Drive-Link
  «Jeder mit dem Link»).

## Neu in Build 238–261

- **253–255 Gregorio-Abgleich:** verlustfreier GABC-Import/-Export (Rohformen,
  Sonderschlüssel, Virgula, Custos, alle Kopffelder), Übersetzung `[..]`,
  `<alt>`, Textauszeichnung `<b> <sc> <c> <ul> <e>`; Kopffelder commentary
  (oben rechts), mode/mode-differentia (Annotation), book (Untertitel).
- **254/258 b-Regel:** ♭ gilt standardmässig bis zur nächsten Divisio
  (Nutzerentscheid); Solesmes-Regel (bis Wortende) per Schalter im Orgelteil.
- **256** PDF-Seitenumbruch nie im System (Sperrzonen in Bildkoordinaten).
- **257** Drive-Upload prüft Zielordner (Papierkorb → Standardordner + Hinweis).
- **259** PDF-Druckqualität wählbar (150–400 dpi, Standard 300); Banner
  «Neue Version» mit Übernahme des offenen Stücks.
- **260** Abschnittsabstand einstellbar; kein Leerraum bei Abschnitten ohne Titel.
- **261** Zweizeilige Initiale (Option «2-zeilig», Kopffeld `notator-initial-lines: 2`).

## NOH-Notenbibliothek

- Liegt unter `noh/` (https://krohnoshub.github.io/notator/noh/), gepflegt im Chat
  «Digitale Musiknotenbibliothek erstellen». Knopf «In Notator» öffnet
  `../#song=Titel` → Notator sucht den Titel direkt in GregoBase.
- Der Notator-Service-Worker (Bereich /notator/) deckt noh/ mit ab
  (Netz zuerst, Kopie im Cache); offline wird für noh/ nie index.html ersetzt.

## Offen / Ideen

- «PDF lesen», Neumenformen: Mora (412), ♭ (414) geometrisch; Virga (413) seit 429 abgeschaltet.
- «PDF lesen», offen nach Runde 15: hohle Notenköpfe werden nicht erkannt; senkrechter Abschlussstrich am Systemende in schmalem Satz gilt als Trennstrich (eine pauschale Regel würde 37 echte Striche am Zeilenende löschen); Modus links vom ersten System ohne Initiale; Strophen untereinander – nur die erste wird gelesen. Quilisma, Liqueszenz, Oriscus, Rhombus, Iktus, Episem
  werden nicht erkannt – per KI zu teuer (Kostengrenze 0.10 USD/Seite, Entscheid Matthias 23.11.2026), geometrisch bisher
  zu unzuverlässig. Nacharbeit von Hand.
- «PDF lesen», Notenzahl: nach Build 412 noch 7–8 fehlende und ~13 zusätzliche Noten auf 32 Systemen (Tiefe Noten nahe dem Text,
  Druckflecken, Custos am Zeilenende, Teile verzierter Neumen; beim Salve mater weicht zudem das Soll vom Druck ab).
  Custos per Tonhöhe (= erste Note des nächsten Systems) erkennen versucht: entfernt echte Schlussnoten, verworfen.
- Alleluja-Vorlagen (wie Gloria Patri): recherchiert, zurückgestellt.
- Schriftart der Initiale (Drop-Cap) wählbar machen (Idee 08/2026, nicht priorisiert).
- Teilen: sehr lange Stücke ergeben lange Links (Alleluia ≈ 2600 Zeichen).
- Zurückgelegt (Gregorio-Vergleich, optional): **NABC** (adiastematische St.-Galler/Laon-Neumen über dem System) und **TeX-/Gregorio-Export**.
  Verworfen: Chorzeichen, Klammern, Polyphonie, 2/5 Linien, Doppelschlüssel-Anzeige.
