# Notator – gesammeltes Wissen (Lehren, Entscheidungen, Hintergründe)

Ergänzt `CLAUDE.md` (Arbeitsablauf, Sicherheit) und `NOTES.md` (Änderungsübersicht).
Hier steht, was sich nicht aus dem Code ablesen lässt: Lehren aus Fehlern, Entscheidungen von Matthias
und Eigenheiten von exsurge. Stand: Build 402, 16.11.2026. **Neue Erkenntnisse und Entscheidungen hier
nachtragen** (kurz, mit Datum oder Build), damit alle Sitzungen – claude.ai und Claude Code – denselben Stand haben.

## 1. Zusammenarbeit mit Matthias

- Deutsch, Schweizer Schreibweise, per Du; kurz und konkret, keine Floskeln.
- Sinnvoll selbst entscheiden statt unnötig nachzufragen; **vor grösseren Features** Vorgehen kurz vorschlagen.
  Bei Gestaltungsfragen gern Varianten visuell zeigen, bevor umgesetzt wird.
- Unsicherheiten offen benennen; klar trennen zwischen «getestet», «nur im Code gelesen» und «muss im Browser geprüft werden».
- Matthias nutzt Notator als installierte App auf dem **Android-Handy** (PWA), im Browser am **PC** und auf dem
  **Tablet an der Orgel** (zusammen mit NOH-Notenbibliothek und Schola-Planer; Bildschirm soll wach bleiben).
  Fehlermeldungen kommen meist als Handy-Screenshot.
- «Funktioniert nicht» nach einem Update: zuerst prüfen, ob die neue Version schon geladen ist
  (Build-Nummer; Service-Worker-Cache – App ggf. zweimal neu laden). Ist schon mehrfach vorgekommen.

## 2. Testlehren

- **Einlesen ≠ Darstellen.** exsurge hat getrennte Pfade für das Parsen und das Rendern. Dass ein Text oder Tag
  das Parsen übersteht, beweist nichts über die Darstellung (Beispiel: `<sp>` kennt nur Notators Import,
  der Renderer gab ihn wörtlich aus). Jede Änderung an GABC-Erzeugung oder Notensatz im **echten Notenbild** prüfen
  (`tests/visual/run.js`, Playwright-Screenshot oder PDF).
- **Abweichung in der Datenstruktur ≠ sichtbarer Fehler.** Ein «Fix» für eine nur im Datenmodell sichtbare
  Abweichung hat schon einmal einen echten Darstellungsfehler erzeugt. Erst den sichtbaren Fehler belegen.
- **Synthetische Testbilder reichen für «PDF lesen» nicht.** Auflösung, Ausschnitt und Linienabstand echter
  PDF-Seiten weichen ab. Bei der Bilderkennung früh Diagnose-Logs einbauen und echte Konsolenausgaben von
  Matthias holen. `gregGst()` schreibt nur in die Statuszeile, nicht in die Konsole – ein leeres Konsolen-Log beweist nichts.
- Nach einer Nutzermeldung nicht nur die gemeldete Stelle flicken, sondern alle gleichartigen Stellen systematisch prüfen.
- Playwright-Tests: Beim Start öffnet sich nach ca. 2 s die Bibliothek – warten, dann `closeModal()`.
  `page.evaluate` nie auf einen unbeendeten Promise warten lassen (hängt); in `() => { … }` einwickeln.
  PDF-Erzeugung lässt sich mit lokal eingebundenem jsPDF und `window._ntCollect` (Seitenbilder abfangen) prüfen.

## 3. exsurge: Eigenheiten und Notator-Patches (`src/vendor/exsurge.js`)

- Notator-eigene Patches: `patchDividerLeadingSpace` (Abstand vor Divisio), `patchTextOnlyTrailingSpace`
  (notenlose Direktiven wie *Ant.*, *Ps.*, *ij.* nur mit kleinem Folgeabstand statt Wortabstand),
  `patchNeumeFinalNoteBoundsForSpacing` (Mora/Episem/Iktus auf einer **nicht letzten** Note blähte den Abstand zur
  Folgeneume auf), `patchAnnotationDropCapSpacing`; `ChantLineBreak`: `this.justify = false` (keine gedehnte Zeile
  vor erzwungenem Umbruch); Strophen: nach mehrzeiligem Text (`lastMulti`) landet einzeiliger Text wie «Amen» auf der untersten Zeile.
- **Build 443:** `createMappingFromWord` gab bei einer Silbe, deren Gruppe nur ein Vorzeichen enthält («vé(ix)(i)runt»), statt eines
  ChantMapping ein Array zurück – das ganze Wort fehlte im Notenbild und im Import (Media vita, GregoBase-Schreibweise). Notator-Patch:
  Silbe an die nächste Gruppe weitergeben. TextOnly-Notationen haben in exsurge immer `lyricType` 0 – ob eine notenlose Silbe zum Wort
  gehört, erkennt der Export am gleichen `mappingIdx` (ein Mapping je Wort).
- **Build 444 (exsurge-Patches):** In `createNoteFromData` erzeugte das zweite «v»/«s» («hvv», «gss») eine neue Note ohne Tonhöhe
  (Standard = «g») – jetzt übernimmt sie die Tonhöhe der ersten. In `createMappingFromWord` wird Neumenschrift nach «|» (nabc) und
  «[alt:…]» aus der Gruppe entfernt und «( )» wie «()» behandelt.
- **Build 462:** Kursiv in einem Teil einer Silbe («é(h)m<i>i</i>nus(fh)», nicht gesungener Vokal im Antiphonale) bleibt als «_» in der Silbe
  («m_i_nus»); vorher wurde das ganze Wort kursiv (auch die erste Silbe, über den Rückgriff auf die Wortquelle). Ganz kursive Silben
  behalten das Kennzeichen `italic`. Ältere Dateien mit «_é_», «_minus_» in den Silben bleiben kursiv – Stück neu aus GregoBase laden.
- **Build 463:** Die Orgel-Textzeile (`clCleanText`) entfernt «_» (Kursivzeichen); abcjs zentriert jede Strophenzeile einzeln, deshalb
  rückt `clAlignVerseNums` nach dem Zeichnen Zeilen mit Strophennummer auf einen gemeinsamen linken Rand (wie im Choral).
- **Build 464 (06.12.2026, Meldung Matthias):** «Text zuerst» + Einfügen: Das Silbenfeld enthält die nächste Silbe aus dem Text – beim Einfügen
  vor dem Ende landete sie an der Einfügestelle. Jetzt gilt sie dort nicht (`gregTextQueueInsert`); nur eine selbst getippte Silbe (Feld ≠
  `window._gregTqFilled`) wird übernommen, die Warteschlange rückt nicht vor. Die Silbe kann direkt unter der Note eingegeben werden.
  Orgel: notenlose Silben wurden der nächsten Silbe vorangestellt (gedacht für elidierte Vokale «e-lé-i-son»). Steht der Text direkt
  nach einem Trennstrich («(::) ℟. Roráte.()», Meldung Rorate caeli), ist er jetzt ein eigener Textblock (`alone`) vor einem Zeilenumbruch.
- **Build 465:** «1. Nei-»: abcjs zentriert die breite Silbe «1. Ne» unter der Note, die Lücke zur Folgesilbe war ~6 px (Wortabstand sonst ~9 px).
  Jetzt hängt die Orgel-Textzeile an Silben mit Strophennummer «\u00a0~» an (mit Trennstrich: «\\-» als Zeichen, dann «\u00a0~»).
  Verworfen: Platzhalter «y» nach der Silbe (belegt immer einen ganzen Notenplatz, ~36 px); abcjs entfernt angehängte reine «\u00a0»,
  «~~» ergibt nur ein Leerzeichen (SVG fasst zusammen); «\u2800» (Braille-Leerzeichen) wirkt, hängt aber von der Schrift ab.
- `<i>…</i>` wird intern wie `_…_` als Kursiv behandelt (exsurge kannte nur `_`). Folge: `lyric.text` verliert
  die Tags schon beim Parsen – für die Erkennung `lyric.originalText` lesen.
- exsurge färbt «V/.», «R/.», «A/.» fest rot → `gregNeutralizeRubricRed()` setzt nach dem Rendern auf Schwarz.
- Direktiven immer als `<i>Ant.</i>() Silbe(…)` exportieren (mit `()` und Leerzeichen). Ohne `()` verschmilzt
  der Text mit der Folgesilbe, und die Silbenzentrierung (`findVowelSegment`, Vokalpriorität a, e, i, o, u – nicht
  von links) setzt die Neume über die Direktive.
- `ij.`, `iij.`, `Ps.` usw. dürfen nie einen Bindestrich zur Folgesilbe bekommen.
- Neumen: Salicus ist eine **3-Noten**-Figur (Oriscus auf der mittleren Note, `fgoh`); Scandicus ohne angehängtes `v`;
  Climacus beliebig lang (`NEUME_OPEN_ENDED`, «Fertig»/Enter schliesst ab).
- Mora: `fe..` (zwei Punkte nach der letzten Note, GregoBase-Schreibweise) wird als Mora auf **beiden** Noten gelesen,
  exportiert wird die eindeutige Form `f.e.`.
- Ein «*» mit Leerzeichen danach ist ein normales Zeichen, kein Fett-Markup.

## 4. GregoBase und Quellen

- Zugriff über den eigenen Proxy `notator-gregobase-proxy.matthias-krohn.workers.dev` (GregoBase erlaubt keine fremden
  Browser-Origins). Download braucht `format=gabc&elem=1`.
- Kopffelder: `mode` → Annotation, `book` → Untertitel, `office-part` bewusst ignoriert; GregoBase-Importe mit `drop-cap: auto`.
- **Melodie aus GregoBase übernehmen ist meist sicher, Text und Satzzeichen nicht:** Bei einer Vorlage aus einer anderen
  Ausgabe jede Silbe samt Komma, Punkt, æ usw. gegen das Ziel-PDF prüfen (Text-Extraktion), bevor ein Stück als fertig gilt.
- **GregoBase-Akzente weichen vom Druck ab:** Viele Drucke (z. B. Liber Usualis) setzen Akzente auch bei Zweisilbern
  (máter, nóstra, Jésum) und drucken «æ»; GregoBase lässt diese Akzente weg und schreibt «ae» (geprüft am Salve Regina, 15.11.2026).
- Psalmtöne aus jgabc (gemeinfrei); Gloria-Patri-Vorlagen aus GregoBase («Gloria Patri I–VIII»).

- **GregoBase-Suche absichern (Build 483, 21.12.2026, Meldung Matthias «schon wieder keine Treffer»):** Diesmal lief GregoBase (Proxy, Index
  A–Z, Download geprüft); gesucht wurde «518». `gregSearchGregoBase` wählt die Indexseite nach dem **ersten Buchstaben** – beginnt der Begriff mit
  Ziffer/Zeichen, kam still eine leere Liste. Jetzt: `gregGbCleanQuery` (Buchnummern SR/KG/GL…, Nummerierung, ℣/℟ vorne weg), reine Nummer = ID
  (`gregGbParseId`, auch bei «erneut suchen» und für Links `/chant/<id>`), Meldung «Kein Titel» statt «Keine Ergebnisse». **Gegen stille Ausfälle:**
  Index ohne Stück-Links (ausser X, Y – dort gibt es wirklich keine) → Fehler «GregoBase hat seine Seiten verändert». GitHub-Prüfung
  **«GregoBase live»** (`.github/workflows/gregobase-live.yml`, täglich 04:17 UTC + bei jedem Push) sucht mit Notators eigenem Code beim echten
  Dienst (Salve Regina, Alleluja→Alleluia, Kyrie, Puer natus; ≥ 500 Links unter S; Download #1143) – schlägt sie fehl, mailt GitHub.
  In der Cloud-Umgebung ist der Proxy gesperrt: dort nur `tests/gregobase-suche.test.js` (nachgebildeter Index). `tests/gregobase-stichprobe.test.js`
  lädt noch über `gregobase.selapa.net/download.php` und lief zuletzt aus dem Cache – bei Fehlern dort zuerst die Adresse prüfen.

## 4a. Silbentrennung (Latein)

- **Regel (festgelegt 15.11.2026, an den Scans des PDF-lesen-Testsets geprüft):** Ein **gedruckter Trennstrich gilt immer**.
  Wo keiner gedruckt ist, gilt die **Solesmes-Konvention**: Konsonantengruppen (ct, mn, pt, gn, st, Konsonant + l/r) gehen ganz
  zur nächsten Silbe – «be-ne-dí-cta», «dí-ctus», «frú-ctus», «San-ctus», «ó-mni-um», «no-stra», «a-gnus»; ebenso sc, ps.
  x bleibt vorne («ex-sul-tá-te»); in «alleluia» ist «ia» eine Silbe («Al-le-lú-ia»).
  Belege im Druck: Graduale «re-ctos», «sol-e-mni-tá-te»; Liber Usualis «bene-dí-ctum».
- **Build 447 (26.11.2026):** `ntPtSyllabify` an rund 12 000 Wörtern (Soll des Testsets + 430 GregoBase-Dateien) geprüft. Korrigiert:
  «quia» blieb ungetrennt (i nach qu galt als konsonantisch) → «qui-a»; «aé/oé» = æ/œ mit Akzent → «saé-cu-la», «praé-mi-um»;
  «-ael» am Wortende getrennt → «Is-ra-el», «Mi-cha-el»; x zwischen Vokalen geht zur nächsten Silbe («Sur-ré-xit», «du-xit» – so im
  Testset gedruckt), nur die Vorsilbe «ex-» behält es («ex-áu-di», «ex-ér-ci-tus»); «Sic-ut» (Build 430); â ê î ô û sind Vokale.
  Bewusst nicht geändert: Vorsilben («Ad-o-ré-mus», «in-i-mí-ci», «sub-le-vá-mus») – die Drucke trennen uneinheitlich; restliche
  Abweichungen (7 %) sind überwiegend klassische statt Solesmes-Trennung in GregoBase («om-nes», «Sanc-tus»).
- Ausnahme: Drucke mit klassischer Trennung (Cantus Mariales 1906: «díg-ni-or», «om-nes») – dort folgt das Soll dem Druck.
- **Fehlender Trennstrich heisst nicht «keine Silbengrenze»** (geklärt August 2026): Ältere Drucke setzen Trennstriche unvollständig,
  z. B. Liber Usualis, Hymnus «Audi benigne Conditor»: gedruckt «Cóndi-tor» (GregoBase und Notengruppen: Cón-di-tor),
  «confi-téntibus» = ein Trennstrich für fünf Silben. Verlässlich ist die **Aufteilung der Notengruppen** über dem Text.
- Umgesetzt in Build 403 (16.11.2026, Auftrag Matthias): `ntPtSyllabify` (`src/js/3-orgel-und-mehr/160-psalmton-assistent.js`;
  Psalmton-Assistent, Strophen, «Text zuerst») gibt den längsten zulässigen Silbenanfang einer Konsonantengruppe an die
  nächste Silbe; Prüfung mit `tests/silbentrennung.test.js` (31 Wörter). Gesetzte Bindestriche im Text haben weiterhin Vorrang.

## 4b. PDF lesen (Stand Testset, 15.11.2026)

- Neuaufbau als Prototyp ausserhalb der App (Plan, Messungen und Soll-Fälle: `docs/pdf-lesen-plan.md`, `tests/pdf-lesen/`; Scans nur lokal, aus dem Drive holen).
- Tonhöhen, Schlüssel und Trennstriche geometrisch; Text per KI, ein Aufruf je Seite.
- **Modell für den Text: Sonnet 5.5** (`effort: low`): nach den Verbesserungen 89 % Silben (3 Läufe, kaum Streuung; Stand 7.11),
  ca. 0.01 USD je Seite – so gut wie Opus 5.5 mit dem früheren Ablauf, bei halben Kosten (Opus mit dem neuen Ablauf
  nicht gemessen). Der anfängliche Akzent-Vorsprung von Opus lag an Fehlern im Soll (GregoBase-Akzente) und an
  Kommas, nicht am Modell (`docs/pdf-lesen-plan.md` 7.8–7.10). Haiku 5.5 ist schlechter als Tesseract.
- **Initialen** können zwei Systeme hoch und breiter als erwartet sein (Zier-«G» Gaudeamus) und stehen auch mitten auf
  der Seite (Hymnus-«A»): bei jedem System suchen; im KI-Bild links vor die Zeile setzen. Im Prompt verlangen, dass jede
  nummerierte Zeile für sich bleibt – sonst zieht Sonnet gelegentlich Zeilen zusammen.
- **Bildausschnitt grosszügig:** Der Textstreifen muss unten Unterlängen und Kommaschwänze enthalten, sonst werden
  Kommas als Punkte gelesen – das sieht aus wie ein Lesefehler der KI. Lange Zeilen teilen statt verkleinern.
- **JS-Fassung (Build 408):** `src/js/2-choral/172-pdf-geometrie.js`, Funktionen `pg…`. Muss sich wie der Python-Prototyp
  verhalten (Test `tests/pdf-geometrie.test.js`). Stolperstellen beim Übertragen: PIL dreht bikubisch mit **a = −1**
  (nicht −0.5) – sonst kippen einzelne Notenköpfe; Python rundet .5 zur geraden Zahl (`pgRound`); im Node-Test
  `vm.runInThisContext` statt eigenem `vm`-Kontext, sonst wird die Bildverarbeitung rund 100-mal langsamer.
- **In der App:** `src/js/2-choral/174-pdf-lesen-neu.js` (Build 409 hinter Schalter, seit Build 410 der einzige Weg;
  Entscheid Matthias 23.11.2026). Der alte Vision-Weg ist entfernt (im Git-Verlauf bis Build 409).
  Stückgrenze = System mit Initiale. Messlauf über die echte
  Oberfläche: `tests/pdf-lesen/run-neu-playwright.js` (`--mock DIR` mit gespeicherten KI-Antworten = kostenlos;
  `--pdfjs DIR`, wenn cdnjs gesperrt ist – in der Cloud-Umgebung der Fall).
- **Modus (Build 411):** nur die Angabe direkt über der Initiale (`pgModeBox`): als Zeile «M<n>» ins KI-Bild, Antwortfeld
  `modes`. Testset: 4 von 7 Stücken richtig; bei Gaudeamus und Salve Regina steht dort keine Angabe.
- **Notenzahl (Build 412, 23.11.2026):** Hauptursache fehlender Noten war die zweite Note senkrechter Paare (Clivis/Pes):
  Das Öffnen des Bildes trennt sie nur als schmalen Rest ab, der als «zu klein» verworfen wurde. Jetzt gilt ein solcher Rest
  direkt über/unter einem Notenkopf als Note, gelesen **nach** seinem Nachbarn. Pauschal kleinere Mindestgrössen schaden
  (mehr Zusatznoten und falsche Tonhöhen). Der Rückstand der App (pdf.js) gegenüber pdftoppm kam von demselben Effekt.
  Diagnose: `globalThis._pgDiag = []` sammelt verworfene Flecken mit Grund. `globalThis._pgNurPrototyp = true` schaltet
  die Ergänzungen ab (Vergleich mit dem Python-Prototyp im Test).
- **Soll-Fassungen und Zeichen:** GregoBase-Soll lässt teils Mora-Punkte weg (Salve mater: keine), Bewertung zählt dort
  richtige Funde als falsch. `[ll:1]`, `[oh:h]` u. ä. in GABC sind keine Noten.
- **Kostengrenze (Entscheid Matthias 23.11.2026):** «PDF lesen» darf höchstens **0.10 USD pro Seite** kosten. Neumenformen
  per KI (Opus ≈ 0.25 USD/Seite, Sonnet ≈ 0.13 USD und ungenau, Versuch 7.17) lohnen sich nicht, weil ohnehin keine
  100 % erreicht werden – nur geometrisch (kostenlos) erkennen; Rest von Hand.
- **Neumenformen (Stand Build 413):** geometrisch erkannt werden Mora-Punkte (77 % gefunden, 80 % richtig) und Virga
  (frei endender Hals rechts; 20 % gefunden, keine Fehlmeldung). Iktus und Episem geometrisch versucht und verworfen
  (Linienreste, Hilfslinien und Hälse sehen gleich aus: 7–18 % richtig). Lieber ein Zeichen weglassen als falsch setzen.
- **♭ (Build 414):** im Bild ohne Notenlinien zerfällt das Zeichen an der Linie in Hals und Bauch – Teile mit gleichem linken
  Rand wieder zusammensetzen (Lücke bis Liniendicke + 0.25 Linienabstand). Tonhöhe aus dem Bauch, gehört zur nächsten Note.
- **Gegenprobe (Build 415, 23.11.2026):** Regeln, die nur am Testset entstehen, überprüfen. Auf zwei neuen Seiten
  (Parce Domine, Tu es Petrus; `cases/`) hielt die Paar-Regel Iktus-Striche (schmal, doppelt so hoch wie breit) für Noten.
  Seither: Notenrest 0.23–0.40 Linienabstände breit, Höhe/Breite 0.85–1.7. Eine Regel «Note im ♭-Kasten entfernen»
  half der Gegenprobe, schadete aber dem Testset (falsche ♭ entfernen echte Noten) – verworfen.
  Neue Testseiten: Scans im Drive-Ordner über «Notator», Soll aus der gleichnamigen `.notator`-Datei im Unterordner
  (in Notator laden, `gregBuildGABC()`, auf die gedruckten Systeme verteilen, Akzente nach dem Druck). Achtung: gleicher
  Name heisst nicht gleiches Stück (Ostende nobis: Antiphon im Scan, Alleluja in der Datei), Orgelsätze sind keine Quadratnotation.
- **Gegenprobe 2 (Build 416, 23.11.2026):** Systemsuche hatte drei Annahmen, die das Testset nie verletzte: eine Spalte je Seite,
  ein Linienabstand je Seite (±25 %), Systeme reichen über die Seitenmitte. Seither: Doppelseite teilen, wenn in der Mitte (40–60 %)
  eine Stelle liegt, durch die fast kein System läuft (`pgColumnSplit`; Toleranz 0.3 Linienabstände wegen Schräge); Linienabstand je
  System (70–160 % des Seitenwerts – die handgeschriebene Zeile bei Tu es Petrus hat 62 %, das gedruckte Gloria bei Signum magnum 74 %);
  zusätzlich links/rechts nach Linien suchen. Typischer Abstand nur aus gleichmässigen Vierergruppen: pdf.js liefert Textzeilen
  (englische Übersetzung) als Linienkandidaten, die den Median verdarben – mit pdftoppm trat das nicht auf, also immer **in der App** messen.
  Ein Druck mit gleichem Titel kann eine andere Melodie haben (Vox clara: dominikanisch c4 im Scan, monastisch c3 in der Datei) – Soll dann vom Druck ablesen.
- **Gegenprobe 3 (Build 417, 23.11.2026):** Feste Grössengrenzen brechen beim nächsten Druck (Gloria-Systeme mit 69 % fielen
  unter die 70 % aus Build 416). Besser ein Merkmal: abweichend grosse oder nur am Rand gefundene Systeme gelten nur mit erkanntem
  Schlüssel – und sie dürfen die typische Notenkopfgrösse der Seite nicht mitbestimmen (sonst wurde bei Tu es Petrus ein Fleck zur Note).
  In feinem Druck beginnen die Linien bis 0.6 Linienabstände vor dem Schlüssel (Suchfenster jetzt 0.9). Senkrechte Scannerstreifen
  am Rand sind keine Initiale (Mindestbreite 0.6 Linienabstände). Vergleich mit Build 416: alle älteren Fälle unverändert.
  Der Prototyp-Vergleich (`tests/pdf-geometrie.test.js`) lässt seither 1 Note/Textgruppe Unterschied je System als Hinweis zu
  (Rundungs-Grenzfall bei ad-te-levavi).
- **Gegenprobe 4 (Build 418/419, 23.11.2026):** Handschriftliche Akkordbuchstaben über den Systemen sind auf vielen Blättern
  von Matthias (Campion, Vox clara, Dominus dixit): «B», «Es» ergaben falsche ♭, Federstriche falsche Divisiones minimae.
  Seither ♭ nur auf der b-Stufe des Schlüssels (`pgBSteps`, beide Oktaven) und Divisio minima nur ab 0.05 Linienabständen
  mittlerer Strichbreite (gedruckt 0.09–0.21; die Regel spart netto 5 von 63 Trennstrich-Fehlern, kostet aber einzelne feine
  echte Striche). Was die KI auf Anweisung weglässt (Strophennummer, ℣, Ps.), steht trotzdem als Tinte im Bild und verschob die
  Silbenzuordnung – deshalb liefert die KI diese Zeichen jetzt mit (`PG_SIGN_RE`), sie dienen nur der Zuordnung. Eine Regel
  «Textgruppen links der ersten Note weglassen» war falsch: dort steht auch echter Text ohne eigene Noten («Ma-» in Salve mater).
  Neusatz-Drucke (Surrexit) und GR-Satz mit F-Schlüssel werden fast fehlerfrei gelesen; schwierig bleiben blasse, handbeschriebene Scans.
- **Gegenprobe 5 (Build 420, 23.11.2026):** ♭ am Systemanfang direkt nach dem Schlüssel (Antiphonale Monasticum, Gaudeamus)
  fiel in die Schlüsselzone – die Sperrzone für ♭ ist jetzt 0.5 statt 1.2 Linienabstände. Zwei Soll-Dateien des Testsets hatten
  diese ♭ nicht (Gaudeamus «no,», Surrexit «tu-i») – nachgetragen. **Soll-Lehre:** GregoBase schreibt Phrasenenden teils als Iktus +
  Episem («f'_»), wo der Druck einen Mora-Punkt hat (Cantus selecti, Mittit) – vermeintliche Fehlfunde erst am Druck prüfen.
  Bei schwer lesbaren Vorlagen (blass, handbeschrieben, melismatisch) lieber den Fall weglassen oder auf den sicher ablesbaren
  Teil zuschneiden, als ein unsicheres Soll zu messen.
- **Neumentypen (Runde 6, Build 422, 24.11.2026; Hinweis Matthias: «Porrectus statt Torculus»):** `evaluate.js` meldet jetzt
  den Neumentyp je Silbe und die häufigsten Verwechslungen. Bei richtiger Notenzahl stimmt der Verlauf fast immer (99–100 %); falsche
  Typen entstehen fast nur durch fehlende/zusätzliche Noten und durch verrutschte Silbenzuordnung. Die Reihenfolge abgetrennter
  Notenreste («hinter den Nachbarn», Build 412) ist in den Testdrucken richtig: «übereinander = von unten nach oben» machte
  13 Clivis zu Pes – verworfen. Silben ohne Noten kosten bei der Zuordnung jetzt 4 statt 0.8. F-Schlüssel 1.76–1.96, C-Schlüssel
  0.66–1.18 Notenkopfbreiten (Grenze 1.5). Soll-Quelle für neue Testseiten: GregoBase (`gregobase.selapa.net` in der
  Cloud-Umgebung freigegeben; Index über `incipit.php?letter=X`, Download `download.php?id=N&format=gabc&elem=1`).
- **Runde 7 (Build 423, 24.11.2026):** Systemgrössen auf einer Seite können sich fast verdoppeln (Campion: Antiphon 61 px,
  Psalmvers/Gloria 33 px Linienabstand) – erlaubt sind jetzt 45–220 % des typischen Abstands (`PG_SYS_MIN/MAX`), Abstände bis 100 px;
  abweichende Systeme (unter 80 % oder über 125 %) gelten weiter nur mit erkanntem Schlüssel. Prototyp-Vergleich: 1 Trennstrich
  Unterschied je System gilt als Hinweis (Grenzfall auf der Liber-Seite Terribilis, schon vor Build 423).
- **Runde 8 (Build 424, 24.11.2026):** Die «– Choral.pdf»-Dateien im Drive sind Campion-Scans (pdf-lib), keine Notator-Exporte;
  teils vereinfachte Melodien (Soll dann vom Druck). Über dem System: eine lange Hilfslinie war dicht genug, um als Textzeile zu
  gelten – oberhalb braucht eine Textzeile jetzt 0.3 Linienabstände Höhe; unterhalb unverändert (sonst Text als Noten, Ave Maria).
  Noten ab Stufe l brauchen eine seitlich überstehende Hilfslinie (sonst Handschrift). Neumentyp-Fehler sind über alle 28 Fälle
  weiter v. a. fehlende/überzählige Einzelnoten an Silbengrenzen, nicht vertauschte Reihenfolge.
- **Runde 9 (Build 425, 24.11.2026):** Viele falsche Neumentypen kamen von ausgelassenen Silbentrennungen der KI (zwei Neumen auf
  einer Silbe). `pgResyllabify` teilt nur Wortteile mit ≥ 2 Vokalgruppen per `ntPtSyllabify`; Ausnahmen: «saé-cu-la/caé-lum»
  (æ mit Akzent bleibt beisammen), «san-guis» (gu nach n). `pgRepairMerged`: Zeile leer und Vorzeile übervoll → nach Breite der
  Textgruppen teilen. Fünfliniensysteme: pro Seite entscheiden (≥ 60 % der Systeme mit fünfter Linie) – eine Textzeile im Linienabstand
  unter einem System hatte bei Puer natus sonst ein System gelöscht. Bleistiftnotizen neben dem Schlüssel können ihn als F-Schlüssel
  erscheinen lassen; fürs Stück zählt die Mehrheit der Systeme.
- **Runde 10 (Build 426, 24.11.2026):** Gerasterte (graue) Notenköpfe werden von pdf.js hell dargestellt; die zweite Note einer
  Clivis zerfällt dann zu einem 10×10-px-Rest (O gloriosa). Eine Regel «Rest rechts tiefer neben einem Notenkopf = Note» half dort,
  erzeugte aber in 11 älteren Fällen Zusatznoten (Notenzahl 73 → 65 %) – verworfen. Offene Richtung: Schwelle/Schliessen für helle
  Notenköpfe statt Regel für Reste. Moderne Noten (Puer natus, Dies irae, Regina caeli mit Orgelsatz) werden sauber abgewiesen.
- **Bilanz Runden 6–10 (Builds 422–426):** über alle 33 Fälle Notenzahl 70 → 72 %, Gruppierung exakt 43 → 57 %, Neumentyp je Silbe
  91 → 93 % (bei richtiger Notenzahl stimmt der Verlauf zu 99 %), Silben 89 %, Schlüssel 100 %. Torculus/Porrectus-Verwechslungen:
  1 von 782 Neumen im ganzen Testset.
- **Moderne Noten (Build 427, Meldung Matthias 24.11.2026):** Bei schiefen, blassen Fotokopien fehlt die fünfte Linie unter den
  Linienkandidaten, und oft wird nur ein einziges System gefunden – die Seitenregel aus Build 425 (≥ 2 Systeme) griff nicht. Jetzt
  wird die fünfte Linie im Bild gesucht: Bedeckung der Zeile im Linienabstand ≥ 85 % der Bedeckung der eigenen Linien. Einzelne
  Treffer gibt es auch bei Choral (Trennlinie unter dem letzten System bei Virgo Dei Genitrix, Handschriftzeile bei Tu es Petrus) –
  deshalb gilt die Seite nur bei klarer Mehrheit als moderne Notation. Wunsch Matthias: Dateiauswahl erst über «PDF wählen».
- **Build 428 (24.11.2026):** Der Dialog aus Build 427 stürzte ab (`showModal(title, body)` ohne Knopfliste → `btns.forEach`); der App-Test hatte nur den Dialogtext geprüft, nicht die Statuszeile danach. Lehre: bei Meldungs-Tests auch auf `pageerror`/Konsolenfehler achten. `showModal` setzt jetzt «OK», wenn keine Knöpfe angegeben sind.
- **Zweiter Durchgang (Build 429, 24.11.2026, Auftrag Matthias):** Testscans und KI-Antworten liegen nur in der Cloud-Umgebung einer
  Sitzung – in einer neuen Sitzung aus dem Drive neu holen (Ordner `1na4i6KGlePisA8ENF0tQU6mOdrBnd_PO`, Quelle steht in `expected.json`
  unter `source`; zugeschnittene Fälle per CropBox mit pypdf nachschneiden). «Audi benigne», «Viderunt» und «Surrexit/Ad cenam» liessen
  sich nicht eindeutig wiederfinden (fehlen in der Messung). Abstimmung über drei Schwellen (Hauptschwelle ±18): Hauptnote bleibt bei
  2 von 3; ergänzt wird nur, was der **helle** Durchgang an der Stelle eines verworfenen «kleinen» Rests sieht (graue Köpfe,
  O gloriosa +22 %), nicht über der obersten Linie (Akkordbuchstaben). Funde nur der Zusatzdurchgänge ohne Rest waren Striche.
  Breitenregeln trennen echte und falsche Ergänzungen nicht (beide 0.5–0.7 der Kopfbreite). Markierung «⚠ prüfen»: 70 % der
  markierten Systeme haben einen Notenfehler (unmarkiert 37 %), erfasst aber nur gut ein Drittel der Fehler.
  **Modus:** Die KI rechnete «2.», «HYMN I.», «Intr. 2.» nicht um und lieferte leer – jetzt wörtlich liefern lassen, umrechnen in
  `pgModeFromText`. Modus links neben dem ersten System ohne Initiale (Ubi caritas «VI») und kleine Initialen (Tu es Petrus) offen.
  **Virga** abgeschaltet (`globalThis._pgVirga` schaltet ein): 12 % gefunden, 39 % richtig; strengere Halslänge machte es schlechter.
  **Mock-Läufe:** Die KI lässt manchmal eine Zeile aus; gespeicherte Antworten müssen die Zeilennummer behalten (früher verschob
  sich danach alles). Für Vergleiche immer beide Fassungen mit denselben gespeicherten Antworten messen (Mock gegen Mock).
- **Build 430 (25.11.2026, Meldungen Matthias, Runden 11–12):** Keine «⚠ prüfen»-Notizen auf dem Handy war kein Fehler: bei sauberen
  Campion-Drucken sind sich die drei Durchgänge fast immer einig. Deshalb markieren jetzt auch Silben ohne Noten (verrutschte Zuordnung).
  «Ps.», «Vs.», ℣, ℟ bleiben als Anweisung im GABC (`pgSignDirective`; Auswertung ignoriert sie), Strophennummern nicht. Zeichen dürfen nie
  mit dem Folgewort eine Textgruppe teilen (sonst verschob «℣. In» die ganze Zeile); eine Textgruppe kann bis 8 Silben tragen («tri-bulati-óne»).
  Lehren: kurze Systeme stehen auch zwischen Rand und Mitte; in unscharfen Kopien zerfallen Trennstriche in Stücke (zusammensetzen);
  ein Custos am Zeilenende sah wie ein Mora-Punkt aus; gedrehter Randtext rechts vom System zog Silben an sich (Textgruppen > 3 Linienabstände
  rechts der letzten Note zählen nicht); die KI schlägt die Fortsetzungszeile «N+» manchmal der nächsten Zeile zu (zu kurze + zu lange
  Zeile → nach Breite neu verteilen). Ersatzweg nur bei 0 Systemen: Schräge per Projektion, Schwelle 200, Linienschwelle 0.25, System
  auch aus 3 von 4 Linien – die fünf Blätter mit moderner Notation werden weiter abgewiesen. «Sic-ut» ist die Trennung der Choralbücher.
- **Runde 13 (Build 431, 25.11.2026):** Manche Drucke setzen jedes System in zwei Hälften – alle Linien haben in der Mitte eine schmale Lücke;
  ein Bundsteg ist mindestens 1.5 Linienabstände breit. Auf blassen Seiten fehlen einzelne Linien nur in einem Teil der Seite: Nachsuche
  mit Schwelle 200 und 3-von-4-Linien, solche Systeme nur mit Schlüssel; Ausdehnung mit beiden Schwellen messen (längere gilt). Eine
  Linie im Linienabstand neben dem System (Strich unter der Übersetzung) kann als Notenlinie genommen werden: aussen ist die Seite ohne
  Tinte zwischen den Linien. Grössere Lücken in den Linien zuzulassen half Asperges, schob aber bei Gaudeamus das System in die
  Zierinitiale – verworfen. Echte Divisio minima endet unten bei Stufe 4.9–5.1, Unterlängen der Textzeile darüber bei ≥ 5.8.
- **Runde 14 (Build 432, 25.11.2026):** Ein fast vollflächig schwarzer, hoher Fleck links vom System ist der Schatten vom Buchrücken,
  keine Initiale (Füllgrad > 0.75 bei > 4 Linienabständen). Der Hals der ♭-Vorzeichnung direkt nach dem Schlüssel (≥ 1.4 Linienabstände)
  wurde als Trennstrich gelesen – vor der ersten Note gibt es keinen Trennstrich. Divisio minima endet unten bei Stufe ≤ 5.75 (unscharfe
  Kopien), Unterlängen der Textzeile darüber bei ≥ 5.84. **Mess-Lehre:** `cmp.py` muss auch die Trennstriche vergleichen – eine Regel
  (Hals-Test ohne schmale Flecken) änderte die Trennstriche in fast allen Fällen, ohne dass Noten/Silben sich rührten. Soll für Tota pulchra
  aus der eigenen Lesung, am Druck mit eingeblendeten Linien geprüft (100 % dort nur bedingt aussagekräftig).
- **Runde 15 (Build 433, 25.11.2026):** In schmalem Satz steht die erste Note innerhalb der festen Schlüsselzone (1.2 Linienabstände) –
  rechten Rand des Schlüssels aus den Flecken am Systemanfang bestimmen (Suchfenster 0.9 wie `pgFindClef`, sonst fallen Schlüsselteile in
  feinem Druck heraus); ein ♭ direkt hinter dem Schlüssel darf dabei nicht zur Note werden. 37 von 304 Soll-Systemen enden mit einem
  echten Trennstrich – Abschlussstriche am Systemende lassen sich nicht pauschal streichen.
- **Runde 16 (Build 434, 25.11.2026):** Modus links vom ersten System ohne Initiale (`pgModeBoxLeft`, nur oberstes nicht abweichendes System).
  ♭ vor den Mora-Punkten suchen und deren Fläche ausschliessen (Stabat Mater: ♭-Teil als Mora der Vornote). Die Systembreite mit 3 von 4
  Linien auf heller Schwelle zu messen half Pueri «portantes», liess das System aber in Textspalten laufen (Inviolata) – verworfen.
  Ein grosser Buchstabe in der Textzeile unter dem Systemanfang («D» bei Psalm 23) ist keine Initiale. Gegenproben für moderne Notation
  liegen nur im Scratchpad der Sitzung (9 Blätter aus dem Drive: Benedictus, Christus vincit, Dies irae, Ite missa est, Puer natus,
  Regina caeli simplex, Jesu dulcis, Kyrie XII, Victimae paschali) – vor jedem Build prüfen.
- **Versuch feineres Öffnen (25.11.2026, verworfen):** Schlanke, gerasterte Notenköpfe (Rorate caeli) zerfallen beim Öffnen in
  10×10-px-Reste. Kleinerer Kern für alle Systeme: Notenzahl 75 → 64 % (Linienreste werden Noten); als vierter Durchgang nur an Stellen
  verworfener Reste: 75 → 71 %, auch auf Systeme mit vielen Resten beschränkt noch 73 %. Rorate bleibt offen.
- **Runde 17 (25.11.2026, ohne Code-Änderung):** Te Deum (einfacher Ton, Webausdruck mit Akkorden) blind 91 % Notenzahl, 100 % Silben.
  Veni Sancte Spiritus war ein Orgelsatz (10. Gegenprobe, abgewiesen). Popule meus (Doppelseite mit je zwei kurzen Systemen
  nebeneinander, «Hagios | Sanctus») ist als Fall ohne Soll abgelegt – nebeneinanderstehende Systeme werden nicht getrennt (offen).
- **Build 435 (25.11.2026):** «⚠ prüfen»-Notizen (`pgUnsure`) werden rot/fett gezeichnet und 110 Einheiten über dem Anker gesetzt;
  bei −30 lagen sie in der Handy-Ansicht auf der Textzeile und waren blassbraun kaum zu sehen.
- **Strophen untereinander (Build 436, 25.11.2026, Auftrag Matthias):** `pgVerseLines` sucht unter der ersten Textzeile weitere
  Textzeilen gleicher Höhe (Zeilendichte, bis 1.6 Linienabstände vor dem nächsten **nicht abweichenden** System – sechs Strophenzeilen
  ergaben bei Tota pulchra sonst ein Schein-System). Sie kommen als Zeilen «N.k» (k = Strophe) ins KI-Bild, Antwortfeld `verses`;
  geteilte lange Zeilen («N.k+») muss der Prompt ausdrücklich erklären, sonst lieferte Sonnet bei Salve mater gar keine Strophen.
  `pgApplyVerses` verteilt die Silben je System auf die Noten-Plätze (`gregVerseSlots`/`gregVerseApply`); passt die Platzzahl nicht
  zum Stück, werden keine Strophen übernommen. Fehlen Noten (Geometrie), landen überzählige Silben auf dem letzten Platz des Systems.
  Strophentext wird nicht ausgewertet (kein Soll); Mock-Läufe ohne `verses` bleiben unverändert.
- **Build 437 (25.11.2026, Meldung Matthias: Salve mater auf dem Handy schlecht, Titel fehlt):** Die KI antwortet nicht immer gleich:
  in einem von vier Läufen setzte sie die Strophenzeilen «4.2», «4.3» als Hauptzeilen der Systeme 5 und 6 ein (Beschriftung «N.k» sah
  aus wie eine Strophennummer). Seither heissen die Reihen «4b», «4c» …, und beginnt eine Hauptzeile unter einem System mit weiteren
  Textzeilen mit «2.»–«9.», wird einmal neu gelesen (stimmige Antwort gewinnt). Strophennummern werden wie bei der Handnummerierung
  vor die erste Silbe gesetzt (`NT_VS_NUM`). **Titel:** Bereich über dem ersten System eines Stücks als Reihe «T<n>» (bis 9 Linienabstände,
  nicht über das vorige System hinaus); KI liefert Titel ohne Nummer («393. SALVE MATER» → «Salve Mater») und Untertitel («In hon. B.M.V.»),
  Kopfzeilen `name:`/`notator-subtitle:`. **Systemanfang:** Beginnt ein System > 3 Linienabstände rechts vom typischen Anfang, links
  mit heller Schwelle und 3 von 4 Linien nachsuchen (nur bis zum typischen Anfang, nicht vollflächig) – die Linien waren dort blass und
  leicht gebogen. «1.-6.» als Zeichen (`PG_SIGN_RE`) verschlechterte die Zuordnung bei Tota pulchra – verworfen. Ob die Kehrvers-Wiederholung
  auf dem Handy-Screenshot dieselbe Ursache hatte, ist nicht belegt (die KI-Antwort von dort liegt nicht vor).
- **Build 438 (25.11.2026, Meldung Matthias):** Eine Silbe ohne Note («trans») ist im Strophen-Assistenten kein Platz – die weiteren
  Strophen lassen sich dort nicht zuordnen. Ursache war eine fehlende Note: blasse Notenköpfe **auf** einer Notenlinie zerfallen beim
  Entfernen der Linie in 2–3 Stücke, die einzeln als «klein» wegfallen. Jetzt gelten übereinanderliegende Stücke, die eine Notenlinie
  trennt, zusammen als Note, wenn sie notenkopfgross sind (0.35–0.8 × 0.45–0.85 Linienabstände, Fläche ≥ 0.3 Kopffläche); ein drittes
  Stück daneben wird angefügt. Dieselbe Regel ohne Linie dazwischen (zerfallene Köpfe in sprenkligem Druck, «sú-pe-ris») erzeugte
  Zusatznoten in Dominus dixit und Justorum animae (−25 %) – verworfen. Vor dem ersten System mit Strophen steht jetzt ein Doppelstrich,
  wenn das System davor ohne Trennstrich endet (Kehrvers-Wiederholung | Strophe; der Assistent erkennt «1.» nach Doppelstrich als Vorlagenbeginn).
- **Build 439 (25.11.2026):** Titel-Lesung an 8 Stücken live geprüft: Lieder/Hymnen richtig («Tota pulchra», «Attende, Domine»,
  «Stabat Mater»); bei Proprien liefert die KI Gattung («Introitus. I.») oder Anlass («In ipsa ecclesia dedicata») – passt kein Wort
  (≥ 4 Buchstaben) des gelesenen Titels zu den ersten 8 Textwörtern oder fehlt er, wird der Textanfang bis zum ersten Satzzeichen
  (max. 4 Wörter, über Systemgrenzen zusammengesetzt, Initial-Grossbuchstaben normalisiert) Titel und das Gelesene Untertitel.
  **«⚠ prüfen»:** `dy −110` von der Note aus lag im Textbereich des **vorigen** Systems – bei Strophen mitten in deren Zeilen. Jetzt
  `lineTop − 32` (oberer Rand des eigenen Systems, `gregResolveAnchorPosition` liefert `lineTop`), am PC und in der Handy-Ansicht geprüft.
- **Build 440 (25.11.2026):** Systeme, deren Strophenzeile mehr/weniger Silben hat als Notenplätze, bekommen «⚠ prüfen» (am Systemende;
  in Salve mater, Tota pulchra, Attende waren diese Systeme schon markiert). **Grenze Conditor alme:** zwei Systeme fehlen, weil die
  Notenlinien dort im Scan nur noch als Pünktchen erscheinen (keine Zeilenspitze in der Projektion, auch nicht mit Schwelle 200) – die
  Notenköpfe sind deutlich. Ein System aus Notenköpfen statt Linien zu erschliessen wäre möglich, aber ein grösserer Umbau (offen).
  Gaudeamus: niedrige Werte sind vor allem ein Messartefakt (Gloria Patri als eigenes Stück mit Initiale, Soll als ein Stück).
- **Build 441 (25.11.2026):** Die in Build 438 verworfene Variante «Stücke ohne Linie dazwischen» geht mit zwei Bedingungen: Höhe ≤ 1.2 × Breite
  und Mitte innerhalb des Systems (±0.3 Linienabstände). Die Fehlfunde in Dominus dixit/Justorum animae waren 1.3–1.4-mal so hoch wie
  breit (♭-Teile, Striche über dem System), echte Köpfe 1.0–1.05. Mock-Messung: nur Salve mater +1 %, sonst unverändert; Gegenproben abgewiesen.
- **Build 442 (25.11.2026):** Der obere Hals eines ♭ wurde als Note eine Stufe über dem Bauch gelesen («Sán(h)cte(jix…)», Media vita, 6×).
  Eine Note im ♭-Kasten wird jetzt entfernt, aber **nur genau eine Stufe über dem Bauch** – die allgemeine Regel «Note im ♭-Kasten
  entfernen» (Build 415) hatte echte Noten gekostet, damals noch mit vielen falschen ♭ (vor der b-Stufen-Regel aus Build 418).
  Mock-Messung: Media vita +30 %, Inviolata +12 % Notenzahl, keine Verluste; gesamt 75 → 77 %, Tonhöhen 95 → 96 %.
- **GABC-Rundlauf (Build 443, 26.11.2026):** `tests/gabc-rundlauf.test.js` importiert/exportiert alle Soll-Stücke zweimal; vorher waren
  62 von 63 stabil (Media vita verlor «vé…runt»). Gewollte Vereinheitlichungen beim Export: «ed..» → «e.d.», «/» zwischen Neumenteilen,
  ♭ als eigene Gruppe vor der Silbe («(ix)á(i)»).
- **GregoBase-Stichprobe (Build 444, 26.11.2026):** 150 zufällige GregoBase-Dateien importiert/exportiert (Skript nur im Scratchpad):
  vorher 34 auffällig, danach 14 – der Rest sind TeX-Befehle in `<v>…</v>` («\greheightstar», «\textcolor»), die Notator bewusst
  nicht darstellt, und Kopfzeilen. Rohform-Zerlegung (`gregGabcRawTokens`) muss sich genau wie exsurge verhalten (eine Rohnote je
  exsurge-Note), sonst verschiebt sich die Zuordnung «Original-gabc je Note» auf die Nachbarsilben. Alte gespeicherte Rohformen mit
  «vv»/«ss» werden beim Export ignoriert.
- **Build 445 (26.11.2026):** Zweite GregoBase-Stichprobe (277 Dateien): verbleibende Abweichungen sind TeX in `<v>…</v>`, Kopfzeilen und
  seltene Trennstrich-Schreibweisen («rí(c:)a», «sti,(i)* (,)»), bei denen sich nur der Abstand einmal ändert. Orgelfassung (`clGabcToAbc`,
  mit/ohne Begleitsatz) und Choral-Notenbild für 150 Dateien ohne Absturz bzw. leeres Bild; eingebauter Selbsttest 20/20.
- **Build 446 (26.11.2026):** Zwei Noten übereinander (Pes/Clivis in einem Fleck) erst ab 0.9 statt 0.8 Linienabständen Höhe – ein an der
  Linie hängender Einzelkopf (Attende, ~0.85) wurde sonst zu zwei Noten. 0.95 brachte Attende +50 %, kostete aber Ad te levavi – 0.9 ohne Verluste.
- **Build 448 (26.11.2026):** Bisher hängte jede Eingabe ans Ende an (`gregEntries.push`); jetzt zentral über `gregAddEntries`
  (`055-einfuegemarke.js`), das auch Notiz-Anker (`anchorNoteIdx`, Notennummer) hinter der Einfügestelle mitverschiebt. Notengruppe ↔
  Eintrag ist 1:1 (der Import zerlegt Melismen in einzelne Einträge), darauf beruht die Position beim Tippen zwischen Neumen.
  Gefundener Fehler: Der ältere Export (`buildSingleNeumeGABC`, ohne `e.notes`) gab nur so viele Töne aus, wie der Neumentyp vorsieht –
  ein im Feld «Töne» zu einem Punctum ergänzter Ton fiel weg. Jetzt passt sich der Typ beim Übernehmen an (`gregNeumeFromPitches`),
  und überzählige Töne werden angehängt statt verworfen.
- **Build 449 (26.11.2026, Meldung Matthias):** «Töne per Klick» darf nicht mehr Töne annehmen, als der gewählte Neumentyp hat (erst Typ
  wählen, dann Töne). Neumentyp im Notenfenster mit Bild (`gregNeumeSelectWithIcons`, das `<select>` bleibt versteckt die Quelle).
  Gemeldete Silbenverschiebung nach «danach ⇥» liess sich nicht nachstellen (Note anklicken → danach → Neume setzen: Silben bleiben bei
  ihren Neumen); gefunden und behoben nur Stellen, die «neu = letzter Eintrag» annahmen (`gregInputConsumed`/«Text zuerst», Doppel-«:»).
- **Build 450 (26.11.2026, Meldung Matthias):** «Ein Eintrag = eine Notengruppe» (Build 448) gilt nicht für Einträge mit vielen Tönen –
  exsurge zeichnet «efgfddfe» als mehrere Neumen; Klicks dahinter öffneten eine Neume weiter rechts. `gregOrdinalToEntryIndex` und
  `gregEntryToOrdinal` zählen jetzt je Eintrag die Notengruppen seines GABC (`gregEntryNotationCount`, zwischengespeichert am Eintrag).
  Handy: Der Notenbereich (`#greg-canvas-wrap`, Flex-Container mit mitrollender Werkzeugleiste) ignoriert `padding-bottom` beim Scrollen –
  deshalb ein Platzhalter-`div` am Ende, solange das Notenfenster offen ist. Bei 55 % Fensterhöhe blieb zwischen Werkzeugleiste und
  Fenster zu wenig Platz für eine Notenzeile, deshalb 42 %.
- **Build 451 (27.11.2026, Meldung Matthias):** Notenfenster auf dem Handy oben statt unten (unten deckte es die PDF-Vorschau ab).
  Episem-Position fehlte bei 2-Ton-Neumen: Der ältere Export setzte es bei Podatus/Clivis immer auf die 2. Note; jetzt `episemaPos` 1/2
  («f_g» / «fg_»). Vorwahl beim Neumenwechsel (Podatus/Clivis 2, Torculus/Scandicus 3, Porrectus 1) – die Werkzeugleiste übergab vorher
  immer «1». exsurge zeichnet bei der Clivis das Episem in beiden Fällen oben (Darstellung, nicht geändert). Testlehre: Das Notenfenster
  speichert nur bei `change`-Ereignissen (musicDirty/textDirty) – programmatisch gesetzte Häkchen brauchen `dispatchEvent('change')`.
- **Sicherheitsprüfung (Build 452, 01.12.2026, Auftrag Matthias):** Dynamisch statt Stelle für Stelle: `tests/xss.test.js` schickt einen
  Zustand mit HTML-Nutzlast über einen `#n=`-Link und öffnet alle Menüs und Dialoge (95 Zustände); `--tief` vergiftet **jeden**
  Zeichenkettenwert, denn ein präparierter Link setzt auch Felder wie `neumeType`, `pitches`, `div` frei. Einziger Fund: die Eintragsliste
  (`gregEntryLabel`). Nicht erreicht werden Drive-Dialoge (ohne Netz) – dort von Hand geprüft, sie bauen das DOM mit `textContent`.
  exsurge escaped Liedtext in `<tspan>` selbst. CSP: script-src nur genaue Pfade; **bei einem Versionswechsel von pdf.js, jsPDF oder abcjs
  den Pfad in `src/shell.html` mit anpassen** (`tests/csp.test.js` meldet es). pdf.js lädt seinen Worker als Blob mit `importScripts` –
  dafür gilt script-src, der Worker-Pfad muss dort stehen. Lokal sind die CDNs gesperrt: `--libs DIR` mit den npm-Paketen
  (`npm pack pdfjs-dist@3.11.174 jspdf@4.2.1 abcjs@6.7.1`, entpackt). NOH (`noh/`, gleiche Origin, gleiches Google-Token) hat seit
  Build 456 (03.12.2026, Auftrag Matthias) eine CSP ohne `'unsafe-inline'` für Skripte: Daten in `noh/data.js` (mit der Marke `__FILEMAP__` für das
  Apps-Script – falls es NOH neu erzeugt, schreibt es womöglich wieder in `index.html`; dann neu auslagern), Programm in `noh/app.js`, Klicks über
  `data-act` und einen zentralen Listener. Test `tests/noh.test.js` liefert die Seiten über einen abgefangenen Ursprung aus (file:// hat keinen
  eigenen Ursprung für 'self'); ein lokaler Server im Hintergrund war in der Cloud-Umgebung nicht erlaubt.
- **GregoBase-Volltest (Build 453, 02.12.2026, Auftrag Matthias):** `tools/gregobase-volltest.js DIR` prüft je Datei Import, Rundlauf, Noten- und
  Textverlust, Notenbild (sichtbares Markup, fehlende Silben) und Orgelfassung (Download: Index `incipit.php?letter=A…Z` liefert 20 523 IDs,
  `download.php?id=N&format=gabc&elem=1`; drei gleichzeitige Abrufe, etwa eine Stunde; Dateien nur im Scratchpad). Lehren: (1) **Notators
  Rohform-Zerlegung muss Schlüssel genau wie exsurge erkennen** – exsurge liest «c1–c4/f1–f4» an jeder Tokengrenze, auch «(::c4)», «(z0c2)»,
  «(c4d)»; jede Abweichung verschiebt die Zuordnung Rohnote↔Note und lässt Noten/Silben verschwinden. (2) Build 444 hatte für den Rundlauf
  «<sp>V/</sp>» exportiert – exsurge zeichnet nur «V/.» als ℣; der Import liest den Schrägstrich jetzt aus `lyric.originalText` (`.text` hat
  ihn schon verloren). Rundlauf-Test prüft seither auch das gezeichnete Bild. (3) exsurge-Lücke: Glyph «StrophaLiquescent» fehlt (Patch).
  (4) Gregorio-Eigenheiten, die exsurge nicht kennt, beim Einlesen entfernen: `% Kommentar`, `<clear>`, `<v>…</v>`, TeX in `<alt>`/Kommentar
  (`gregStripTex`), `<sp>\Vbar.</sp>` → ℣. Die ersten 4000 IDs sind nicht repräsentativ: dort 98.7 % ohne Befund, über alle 79.6 % (vor
  diesen Korrekturen). Restbefunde: Leerzeichen-Unterschiede im Rundlauf, Text in `<alt>`/Zeilen ohne Noten, einzelne Zeitüberschreitungen.
- **GregoBase-Volltest, zweite Runde (Build 454, 02.12.2026):** weitere Muster aus den späteren GregoBase-IDs: Text vor «V/.»/«R/.» in derselben
  Gruppe («* Deus. R/. Ne.()») zeichnet exsurge nicht → beim Export als eigene Gruppe davor; «* <i>ij.</i>()» verlor die Kursivschrift (Stern
  vor der Kursiv-Prüfung abtrennen); Silbe an einem Schlüsselwechsel mit Note in derselben Klammer («in(c4cd)guis», «De(c4d)») an die Note
  weitergeben – ohne Note in der Klammer («Ae(c3)sti») bleibt sie am Schlüssel; rote Initiale `<v>\textcolor{red}{L}</v>` → «L».
  Bewusst nicht geändert: Leerzeichen nach einem Trennstrich vor einer Silbe («(;)et») – nur Abstand, meist Tippfehler in GregoBase.
  Voller Lauf danach: 83.4 % ohne Befund (vorher 79.6 %). Drei weitere echte Fehler: (1) **exsurge-Absturz bei Oriscus vor gleich hoher
  Note** («joj») – der Zustandsautomat in `createNeumesFromNotes` gab `undefined` zurück, das **ganze Stück** war leer (Patch: Oriscus
  abschliessen). (2) Kopfschlüssel wurde nur als reine Klammer «(c4)» erkannt; bei «<v>…</v>am(c4d)» blieb c3 – alle Tonhöhen um eine
  Terz verschoben, obwohl die Notenbuchstaben gleich blieben (der Volltest verglich nur Buchstaben; prüft seither auch den Kopfschlüssel).
  (3) TeX-Zwangsleerzeichen «\␣» im Kommentar («\Rbar\ Mombr.») stand im Notenbild. Messartefakt: GregoBase-Downloads haben teils
  einen zweiten Kopf («%%» … «%%»); die Analyse muss Abschnitte ohne Noten überspringen (1400 Schein-Befunde «Text fehlt am Anfang»).
  **Lauf 4 (Build 454): 95.0 % ohne Befund** (19 491 von 20 522). Rest: Leerzeichen-Unterschiede im Rundlauf (506), Rundlauf-Inhalt (372,
  u. a. Bogenbefehle «[ull:…]», «{}»), Text mitten im Stück (88, v. a. `<alt>` mit Klammern, «(1)» in `<alt>` öffnet für exsurge eine Gruppe),
  24 Notenfolgen, 16 Zeitüberschreitungen im Notenbild, 6 Abstürze/Hänger (IDs 13355, 15082–15093, 20499). **Offen:** 35 Dateien ganz ohne
  Schlüssel – Notator behält dann den Schlüssel des zuvor geladenen Stücks (nicht geändert; der Import wird womöglich auch für Ausschnitte ohne
  Schlüssel genutzt, das wäre zuerst zu prüfen).
- **GregoBase-Volltest, dritte Runde (Build 455, 02.12.2026):** Fehler, die Notator beim Speichern selbst erzeugte: ein Pes quassus bekam
  ein «i» vor den Oriscus (= Zusatznote), sobald die gespeicherte Rohform nicht mehr galt; Kapitälchen/Fett über eine Silbengrenze
  («I<sc>n(c!d)</sc>») wurden als «%» ohne Ende geschrieben – exsurge machte den Rest der Zeile zu Kapitälchen bzw. liess ihn weg (jetzt
  `gregBalanceStyleTags`: Tags je Textstück schliessen und wieder öffnen). exsurge-Eigenheiten: eine Virgula mit Silbe ist eine Directive
  (lyricType 4) – Wortfortsetzung aus der nächsten Notation ableiten; «s»/«v» in «[cs:sol]» sind keine Strophae (Klammerinhalt beim
  Zerlegen überspringen – erst Lauf 5 fand das); Text vor «R/.» zeichnet exsurge auch auf Silben mit Noten nicht («vel R/. Gus») – als
  eigene Gruppe davor. **Volltest-Lehren:** Die Testseite wird über Stunden immer langsamer und der Browser stürzte bei 12 500 Dateien ab
  (Ergebnis verloren) – Seite alle 300 Dateien erneuern, Browser bei Absturz neu starten, Zwischenstand (`--out` + `.teil`) speichern;
  so dauert der volle Lauf 27 statt über 120 Minuten. Nach jeder Korrektur Lauf gegen Lauf vergleichen (neue Befunde je Datei), nicht nur
  die Prozentzahl. **Lauf 5: 95.7 % ohne Befund**; Rest fast nur Leerzeichen nach Trennstrichen (805, im Bild unsichtbar), Text in `<alt>`
  bzw. mitten im Stück (55), 11 Bild- und 5 Rundlauf-Befunde (Quellfehler wie «* >», Bogenbefehle «[ull:…]», leere «{}»). Kursiv nur auf
  einem Teil einer Silbe («tr<i>i</i>») kennt Notator nicht (nur ganze Silben).
- **GregoBase-Stichprobe in der GitHub-Prüfung (Build 457, 04.12.2026, Auftrag Matthias):** `tests/gregobase-stichprobe.test.js` prüft 324 feste
  Stücke (v. a. solche, deren Befunde in Builds 453–455 behoben wurden, dazu 40 mit bekannten Restbefunden und 40 unauffällige) gegen die erwarteten
  Befunde in `tests/gregobase-stichprobe.json`; neue Befunde lassen die Prüfung fehlschlagen, nach gewollten Verbesserungen `--update`. Die Dateien
  liegen **nicht** im Repo (Rechte der GregoBase-Transkriptionen ungeklärt), sondern werden geladen und zwischengespeichert (`.cache/gregobase`,
  in der Action per `actions/cache`). Dauer ~1.5 min. **Kein Schlüssel im GABC:** jetzt Hinweis-Dialog (Statuszeile wurde vom Neuzeichnen sofort
  überschrieben); interne Aufrufe ohne Schlüssel mit `{quietClef: true}` (Selbsttest).
- **Leerzeichen im Rundlauf (Build 458, 04.12.2026):** 805 GregoBase-Stücke änderten beim zweiten Speichern ein Leerzeichen; jetzt 17. Ursachen:
  (1) exsurge zählt einen Trennstrich ohne Leerzeichen davor zum Wort («be(ih)(::) c» → «be» = Wortanfang, im Bild «be-»): Wortende, wenn im Mapping
  keine Note/Silbe mehr folgt; (2) nach einem Trennstrich (nicht mitten im Melisma) nie die Folgesilbe ankleben; (3) leerer Text am Trennstrich
  («</eu>(::)») klebt ihn nicht an die Noten; (4) Umbruch mitten im Wort («tu(fez)i») wird wie die Folgesilbe angeklebt. Rest: Virgula vor
  Notengruppe, «**», `{…}` nach Umbruch – im Bild unsichtbar.
  **Lauf 6 (Build 458): 99.6 % ohne Befund** (20 433 von 20 522; Lauf 5: 95.7 %), keine neuen Befunde gegenüber Lauf 5. Rest: 55 Text
  (v. a. `<alt>`), 17 Abstand, 11 Bild (Quellfehler «* >», «< … >»), 1 Notenfolge.
- **Bildvergleich Handy (04.12.2026, Auftrag Matthias):** `tests/visual/run.js` prüft zusätzlich die ganze Oberfläche bei 412 × 915 px
  (Noten, Notenfenster, Orgel, Menü). Orgel braucht abcjs aus npm (`npm install --no-save abcjs@6.7.1` oder `VISUAL_ABCJS`). Die
  Referenzbilder hängen an Chromium und Schriften der Maschine: die GitHub-Prüfung vergleicht nur bei Pull Requests (gegen den Ziel-Branch),
  bei direkten Pushes nach `main` also nur der lokale Lauf vor dem Push. Auffällig beim Erstellen: Die Orgelansicht nutzt auf dem Handy nur
  etwa die halbe Breite (bei 100 %) – nicht geprüft, ob gewollt.
- **Testscans «PDF lesen» (02.12.2026):** liegen als `scan.pdf` (gitignored) in `tests/pdf-lesen/cases/<fall>/`; Quelle Drive-Hauptordner
  (Scans) – Ordner `1r8NqX…` enthält Notator-Exporte (`_Choral/_Orgel`), keine Scans. Zuordnung, die nicht aus dem Namen folgt:
  «Surrexit Dominus vere (solemnis).pdf» = Fall surrexit-ad-cenam (AM S. 458), «… (SR 452 - simplex).pdf» = surrexit-dominus-vere,
  «Puer natus in Bethlehem.pdf» = puer-natus, Viderunt = `graduels_versets_alleluia_traits.pdf` PDF-Seite 14 (obere 49 %), Dominus dabit
  obere 47 %, Resurrexi obere 70 %. «Audi benigne» (lateinische Liber-Seite) und «Verbum caro» fehlen im Drive. Gespeicherte KI-Antworten
  eines Laufs (`--live DIR`, 0.76 USD für 49 Seiten) machen alle weiteren Messungen kostenlos (`--mock DIR`, identische Werte).
- **Kammsuche (Build 453):** Conditor alme: Linien so lückenhaft, dass keine Zeile 25 % Deckung erreicht; Notenköpfe und Schlüssel klar.
  `pgCombSearch` sucht in Lücken zwischen gefundenen Systemen vier Zeilenspitzen im typischen Abstand (Schwelle 235, Spitze ≥ 2× Tinte zwischen
  den Linien); solche Systeme sind `odd` und gelten nur mit Schlüssel. Messung (Mock): nur Conditor alme und Ave maris stella ändern sich,
  beide besser; 10 Gegenproben moderner Notation weiter abgewiesen. Salve mater: die «Zusatznoten» sind kleine gedruckte Zeichen neben
  Notenköpfen (kaum kleiner als ein Kopf) – keine allgemeine Regel gefunden, nicht geändert.
- **Versuch schraffierte Notenköpfe (02.12.2026, verworfen):** Rorate/O gloriosa: Köpfe sind schraffiert (weisse Querstreifen), das Öffnen
  löscht sie. Senkrechtes Schliessen (3 px) vor dem Öffnen: Rorate 40 → 80 %, Veni Creator 50 → 100 %, Salve mater 29 → 57 % Notenzahl,
  aber global 77 → 73 % (Attende 75 → 0, Terribilis 78 → 22) und Trennstriche 81 → 76 %. Ein Schalter je System fand kein Merkmal: die
  Schraffur zerfällt nicht in getrennte Teile (diagonal verbunden), der Füllgrad der Köpfe trennt nicht (Rorate 0.90, andere 0.92–0.95).
  Offene Richtung: Schraffur direkt im Graubild erkennen (periodisches Hell-Dunkel-Muster senkrecht im Kopf).
- **Begleitsatz-Korpus (Build 453):** `tools/begleitsatz-korpus.js DIR --step 20` harmonisiert ~1000 GregoBase-Stücke mit den Prüfungen aus
  `tests/begleitsatz.test.js` (dafür als Modul ladbar). Eingabe wie Notators Export bereinigen (Neumenschrift nach «|» verfälschte sonst die
  Melodie). Ausgangslage: keine Invarianten-Fehler, keine gleichgerichteten Parallelen; häufig Stimmüberschneidung, Antiparallelen, weite
  Griffe rechts – dafür Kosten ergänzt (`_clKUeber` 0.6, `_clKAntiAussen` 1.5, `_clKAnti` 0.4, `_clKGriffR` 1). Schnappschuss-Änderung:
  Modus 6 beginnt in Grundstellung statt mit Sextakkord, Modus 5 bleibt einen Akkord länger auf d-Moll. **Bitte an der Orgel anhören.**
  Verbleibend häufig: «Wechsel auf Einzelachtel» (2.4 je 100 Akkorde): von 1458 Fällen 348 direkt nach einer Divisio (Entscheid «immer
  wechseln»), 283 auf dem Schlussakkord, 827 mitten in der Phrase, dort meist von der Melodie erzwungen. Höhere Kosten (4, `_clKEinzel`)
  senkten vor allem die Wechsel nach der Divisio – widerspricht dem Entscheid, verworfen. «Binnenschluss nicht auf Finalis» ist kein Fehler
  im eigentlichen Sinn. Zwei Stellen ohne spielbaren Akkord (Pausen) liegen an Sonderfällen in den Daten (Sprung > Oktave, «Ges» gegen «E»).
- **Systeme nebeneinander (Build 459, 04.12.2026):** Bei Popule meus stehen zwei kurze Systeme auf gleicher Höhe («Hagios o Theos | Sanctus
  Deus»), jedes mit Initiale. Die Ausdehnung eines Systems war nur der längste Lauf der Linien – das rechte fiel weg. Jetzt werden weitere
  Läufe ab 6 Linienabständen Länge und 3 Linienabständen Abstand eigene Systeme (nur mit Schlüssel, Lesereihenfolge links → rechts); Satz in
  zwei Hälften (Build 431) hat schmalere Lücken. Zusätzlich: ein hoher Fleck (> 6 Linienabstände) am linken Bildrand ist der Bundsteg-Schatten
  der rechten Hälfte einer Doppelseite, keine Initiale (er hatte die H-Initialen verdrängt). Mock-Vergleich: alle 49 Fälle unverändert,
  10 Gegenproben weiter abgewiesen. Popule meus (live): Sanctus Deus/Fortis jetzt gelesen; offen bleiben kurze Schluss-Systeme
  («hymás», «nóbis»), deren Text die KI der Übersetzungszeile zuschlägt.
- **Custos** lässt sich nicht an der Tonhöhe erkennen (oft wiederholt die Melodie den Ton ohnehin); in manchen Drucken sieht er
  aus wie eine Note. Versuch verworfen (Build 414).
- API-Key in der Cloud-Umgebung als `NOTATOR_API_KEY` hinterlegen: `ANTHROPIC_API_KEY` kommt dort leer an.

- **Dateiname der PDFs (Build 466, 06.12.2026, Meldung Matthias):** Beginnt der gesetzte Titel mit dem Namen der Notator-Datei («Rorate caeli» → Titel «Rorate caeli (SR 430)»), schlägt `ntFileBaseName` den **vollen Titel** vor – der Abgleich im Schola-Planer findet sonst die Nummer nicht. Weicht der Titel ab («Messe XVII – Kyrie» gegen «Kyrie»), gilt weiter der Dateiname.
- **Orgel-Seitenansicht (Build 467, 06.12.2026, Meldung Matthias):** Mit «an Breite anpassen» wurde ein Blatt breiter als das Fenster auf
  Fensterbreite verkleinert – damit hob das Einpassen jede Änderung der Anzeigegrösse auf (70 % und 100 % gleich gross). Jetzt am PC wie im
  Choral: Blatt = Seitenbreite × Anzeigegrösse, gespeicherte Seitenbreite gilt immer (gleiche Umbrüche wie im PDF), «an Breite anpassen»
  nur auf dem Handy. Unterschied zum Choral: die Orgel-Zeilenumbrüche liegen im Satz fest (abcjs ohne Umbruch nach Breite) – schmaler
  umbrechen bei zu breitem Blatt geht nicht; stattdessen seitwärts scrollen (`#cl-score` ohne `max-width`, `align-items: safe center`).
- **Neumen trennen, «Os» (Build 468, 06.12.2026, Meldung Matthias, Universi/Alleluja Ostende):** (1) Notator schrieb die Noten einer Silbe
  ohne Trenner; exsurge bildet aus jedem Ab-Auf-Schritt einen Porrectus bzw. (mit Auf davor) Torculus resupinus. Jetzt «/» vor der tiefen
  Note, wenn die nächste senkrecht darüber steht (Podatus), sonst danach – ausser der Druck zeigt einen Schrägbalken (beide Noten `kind: 'bar'`).
  Falsch gebildete Porrectus/Torculus resupinus in 6 Fällen: 17 → 3; keine richtige Silbe schlechter. (2) **Abstand taugt nicht als Merkmal:**
  Kopfbreite ≈ 0.5 Linienabstände, Lücke zwischen getrennten Neumen im Mittel 0.17, innerhalb einer Neume oft ebenso gross (beste Schwelle
  0.3: 4 von 86 Trennungen) – verworfen. (3) Steht vor dem ersten Text eines Systems ein Trennstrich mit Noten davor, sind diese Noten
  eine textlose Gruppe (Fortsetzung des vorigen Systems); vorher hatte die erste Silbe die Grenze −∞. (4) **Mess-Lehre:** `evaluate.js`
  vergleicht nur den Tonverlauf je Silbe und sieht nicht, ob exsurge Neumen zusammenzieht – dafür `neumen-vergleich.js` (exsurge-Klassen
  je Silbe). Ein Teil der Abweichungen ist nur Benennung («Punctum+Podatus» ↔ «Scandicus» sieht gleich aus). Grundlinie 6 Campion-Fälle mit
  Soll-Text als KI-Antwort: 82.7 % → 83.2 % gleich gezeichnet. Offen: Punctum inclinatum (Rauten) erkennt die Geometrie nicht («hjIH» → «hjih»,
  exsurge zeichnet dann Torculus + Punctum statt Pes subpunctis), Quilisma ebenso nicht.
  **Notensatz:** exsurge setzt «/» als `intraNeumeSpacing` (0.5 Linienabstände) – doppelt so weit wie im Druck; jetzt die Hälfte (Notator-Patch).
  Notator schreibt mehrere Neumen derselben Silbe schon mit «/»; als eigene Gruppe «(f)(gwhg)» wären es 13 statt 4 Einheiten.
  GregoBase ist in dieser Cloud-Umgebung gesperrt (403), Soll für neue Seiten vom Druck ablesen.
- **Grosser Abstand zwischen Neumen einer Silbe (Build 469, 07.12.2026, Meldung Matthias, Universi):** Nicht die Neumenwahl, sondern der
  Export: Eine silbenlose Neume wurde nur dann in die Gruppe der Silbe geschrieben, wenn sie dasselbe `mappingIdx` hatte (gleiches eingelesenes
  Wort). Von Hand gesetzte/geänderte Einträge haben keines → eigene Gruppe «le(f_e)(f)(gwhg)», exsurge setzt dazwischen den Gruppenabstand
  (13 statt 4 Einheiten). Jetzt gehört ein Eintrag ohne `mappingIdx` zur laufenden Silbe (`continuesRun`); über einen Trennstrich hinweg
  gilt weiter die strenge Prüfung (sonst rutschte eine Neume nach «(;)» ins Melisma davor). Eingelesene silbenlose Gruppen eines anderen
  Worts (Jubilus am Systemanfang) bleiben getrennt.
- **Orgel-Leiste Handy (Build 470, 07.12.2026, Meldung Matthias):** `#cl-toolbar .cl-grp` hatte `white-space:nowrap` – verschachtelte Gruppen
  (Tonart: Abschnitt-Auswahl, Grundton, «→ alle», Oktave; Satz: Begleitsatz, Pedal, ♭, Akkorde) liefen rechts aus dem Bild. Unter 700 px jetzt
  Umbruch, Tonart/Satz/Breite je eigene Zeile, Grundton-Gruppe `display:contents` (Auswahl volle Breite, «→ alle» + Oktave darunter),
  Breite per `order` zuletzt. Geprüft bei 412 und 360 px, Menü voll und halb (Playwright, Überstand-Messung aller Elemente). PC unverändert.
- **Netzstatus und Offline-Kopie (Build 471, 08.12.2026, Auftrag Matthias; gleiches Konzept im Schola-Planer Build 68/69):** Tablet hat nur WLAN, unterwegs
  der Handy-Hotspot. Kopfzeile: Pille «● Online/Offline» (`#nt-net`, grün/rot). `navigator.onLine` ist unzuverlässig – geprüft wird mit einem echten
  `fetch` (no-cors, `cache:'no-store'`) auf googleapis; Hotspot und Heim-WLAN kann der Browser nicht unterscheiden. Offline-Kopie
  (`src/js/2-choral/235-netz-und-offline.js`): Der Schola-Planer lädt Noten-PDFs (Termine der nächsten 28 Tage + alle Messen) und schreibt die
  benötigten Notator-Drive-IDs in `localStorage['sp.needNt']` (gleiche Origin); Notator holt diese Dateien automatisch in die IndexedDB-Bibliothek
  (alle 6 h, 8 s nach Netzwechsel; Schalter `notator-offline-auto`; Stand in `notator-offline`). Nicht überschrieben werden Stücke mit
  ungespeicherten Änderungen. **Der Planer muss einmal geöffnet worden sein**, sonst fehlt die Liste. Im Browser mit Drive-Anmeldung noch
  nicht geprüft. Gesangs-App/Band-App nicht Teil dieses Schritts. Bildvergleich-Referenzen wegen der Pille neu erzeugt.
- **Akkordmenü, gleiche Stufe (Build 472, 09.12.2026, Meldung Matthias, Audi benigne):** Fehlt die b/h-Stufe in der Melodie eines Abschnitts,
  kommen Akkorde mit der anderen Form als Zusatzvorschlag dazu (`alt2`, z. B. g-Moll neben G-Dur). Das Menü speicherte nur die Stufe
  `{d}` – `clHarmonize` nahm für diese Stufe den ersten passenden Akkord (G-Dur), und die Aktiv-Markierung (`cur.d === c.deg`) traf beide.
  Jetzt: bei mehreren Vorschlägen mit gleicher Stufe genaue Vorgabe `{d, i, x}` wie bei «Weitere Akkorde» (`segInfo.candidates[].x/pcs`),
  aktiv ist der Vorschlag, dessen Töne erklingen (`curPcs`). Test in `tests/begleitsatz.test.js`.

- **Build 473 (15.12.2026, Meldungen Matthias):** «Mora usw. nicht mehr da» – die Felder gab es noch, aber im Handy-Fenster (oben, max. Höhe)
  lagen sie unter der klebenden Knopfleiste; der schmale Scrollbalken fällt nicht auf. Lehre: bei jedem neuen Element im Notenfenster auf dem Handy
  (412 und 360 px) prüfen, dass `scrollHeight == clientHeight` bleibt. GABC-Feld war immer `readonly` (seit Build 462 volle Höhe – wirkte wie ein
  Editor); jetzt bearbeitbar, `_dirty` verhindert das Überschreiben beim Neuzeichnen, «Übernehmen» nutzt `gregImportGABCString` (eigener Undo-Schritt).

- **GregoBase-Umbau (Build 474, 15.12.2026, Meldung Matthias):** GregoBase läuft jetzt unter `gregobase.net`. Die Incipit-Seite verlinkt
  `/chant/<id>` statt `chant.php?id=<id>` – `gregSearchGregoBase` fand deshalb **jede** Suche leer (kein Fehler, nur «Keine Ergebnisse»).
  Der Proxy (`_gregobase_incipit`, `_gregobase_download`) funktioniert unverändert; der Download liefert im Kopf `% https://gregobase.net/chant/<id>`.
  Ersatz-Vorschaubild `gregobase.selapa.net/chant_img.php` lädt nicht mehr (nur Rückfall, wenn die eigene exsurge-Vorschau scheitert; neue Adresse
  unbekannt). `tests/gregobase-stichprobe.test.js` nutzt noch `selapa.net/download.php` – die Action war danach grün (evtl. aus dem Cache);
  bei Fehlern dort zuerst die Adresse prüfen. Suche: j = i, æ = ae beim Vergleich; GregoBase schreibt «Alleluia», nicht «Alleluja».

- **Breite bei mehreren Abschnitten (Build 475, 17.12.2026, Meldung Matthias):** `gregRenderAllSections` misst die Breite einmal je Durchgang.
  Beim Hinzufügen gab es noch keine `.greg-sec-content` → gemessen wurde `#greg-canvas-wrap` (ganzer Arbeitsbereich, ~1300 px statt Blatt ~800):
  Zeile 1279 statt 796 Einheiten, dann per `max-width:100%` verkleinert. Auch danach war die Breite eine andere als beim Einzelstück
  ((Inhalt − 20) statt (Blatt − 80)) – Handy 364 → 424/402. Jetzt `gregSectionsCanvasW()` = `gregEffectiveCanvasWidth() − 60` für Bildschirm und PDF
  (`gregLayoutWidth` zieht 20 ab). Folge: Bestehende Stücke mit mehreren Abschnitten brechen am PC etwas schmaler um (wie ein Einzelstück).
  Geprüft 1600 px bei 70/100/160 % und 412 px: Breite vor/nach dem Hinzufügen und beim Abschnittswechsel identisch.

- **Introitus-/Communio-Töne (Build 476, 17.12.2026, Auftrag Matthias):** Communio-Verse (Graduale, z. B. «Dominus dabit», Ps. 84) werden im
  Introitus-Psalmton gesungen, nicht im Offiziums-Psalmton (Beleg: CMAA «Communion Antiphons with Psalm Verses», jgabc `propers.js`
  «communioVerses» → `g_tones['Introit N']`). Daten aus jgabc `psalmtone.js` «Introit 1–8» (`NT_INTROIT_TONES`). Unterschiede zur
  Offiziums-Setzlogik: Intonation auch in der Endung (Töne vor dem ersten «…r»); Endung ohne Akzent = feste Silben von hinten (Introit 1
  «hjh g f fff d.» = «…vi-tá-tem Ja-cob», am Druck bestätigt); Ton 6 «(h | f gh | f gh h) 'hj» = Intonation 1–3 Silben, so dass 'hj auf die
  erste Akzentsilbe fällt (gerade Abstände, wie jgabc); Flexa bleibt auf dem Rezitationston; Gloria Patri dreiteilig (Mediante · Intonation
  der Endung + Mediante · Endung, jgabc `psalmToneIntroitGloriaPatri`). Kurze Halbverse: Intonation fällt zuerst weg. Offiziums-Töne
  unverändert (Fingerabdruck in `tests/psalmton.test.js`). Nur Ton 1 am Druck geprüft; die übrigen Töne folgen jgabc ungeprüft.

- **Graduale «Ton plus orné» und Kadenzregeln (Build 527, 01.01.2027, Auftrag Matthias):** Quelle: «Graduels, Versets de l'Alleluia et Traits», Desclée Nr. 689, 1955 (Drive, `graduels_versets_alleluia_traits.pdf`, gedruckte Seite = PDF-Seite). Verzierte Gradualien: Ton 5 neunmal, 7 zweimal, 1, 2 und 3 je einmal; alle im Test. Nicht die
  offizielle Melodie, laut Fussnote für Kirchen geduldet, die das volle Graduale nicht singen können (S.C.R. 3697). Ton 5 = Anfang und Mitte des feierlichen Tons 8 + Schluss von Ton 5; woher die Mischung stammt, ist ungeklärt. Ton 3 rezitiert auf H statt C. Flexa sinkt nur in 3 und 7.
  **Zwei Regeln, die der Druck durchgehend zeigt und die jetzt für alle Arten gelten:** (1) `ntPtSecondary`: höchstens zwei unbetonte Silben zwischen Akzenten und am Schluss, sonst Nebenakzent. (2) «jr 'ji ij..» in den jgabc-Daten heisst: Der Zusatzton bei dreisilbigem Schluss steht **vor** der Doppelnote. Der Test zu Introitus 1 hatte
  «orta est» falsch als «vom Druck abgelesen» – am Communio-Scan «Dominus dabit» nachgesehen. Für Ton 3 (Mediante) folgt (2) nur aus der gleichen Schreibweise, kein eigener Beleg.

- **Antiphon nach jedem Vers (Build 477, 18.12.2026, Auftrag Matthias):** GABC wie im Graduale: `(::) Dóminus.(f+)` – exsurge zeichnet den Custos
  mit dem Text dahinter; Notator speichert es als `Dóminus.() (f+)`, gleiches Bild, Rundlauf stabil. Vorschlag `ntPtAntGuess`: erstes Wort und erster
  Ton aus dem GABC der Antiphon (aktiver Abschnitt mit Noten, sonst der vorherige); notenlose Gruppen vor dem ersten Ton («<i>Ant.</i>()») überspringen,
  «DOminus» → «Dominus» (Akzent muss man ergänzen – GregoBase-Text hat oft keinen). Ton im Schlüssel der Antiphon, `ntPtAntCue` rechnet in den
  Schlüssel des Psalmtons um (c3 g → c4 i).

- **Beschriftung nach Doppelstrich (Build 478, 19.12.2026, Meldung Matthias, Rorate):** Build 464 machte jeden notenlosen Text direkt nach einem
  Trennstrich zum eigenen Block (`alone`) – auch «<i>Ps.</i>()» vor dem Psalmvers, das dann vor dem Zeilenumbruch stand. Jetzt: ein einzelnes Wort mit
  Punkt und höchstens 5 Buchstaben (Ps., Vs., Ant., ℣., ij.) ist eine Strich-Beschriftung (`bar: true`) und steht vor der ersten Silbe danach
  (wandert mit ihr in die neue Zeile); mehrere Wörter oder längere Wörter («℟. Roráte.», «Dóminus.» aus Build 477) bleiben `alone`.
  Test-Lehre: `tests/begleitsatz.test.js` liest die **gebaute** `index.html` – vorher `python3 build.py`.

- **Feste Zeilenumbrüche in der Orgel (Build 479, 19.12.2026, Meldung Matthias, Rorate):** abcjs streckt jede Zeile ausser der letzten eines Stücks
  (X:-Blocks) auf die volle Breite (`stretchlast` gilt nur für die letzte). Der Platzhalter `y<n>` am Zeilenende ist **kein fester Leerraum** – abcjs
  verrechnet ihn beim Strecken mit (gemessen: Notenabstand ≈ K / (n + c)). Die Schätzung `(cap − _w) × NT_LB_PAD` (Zeichen-Breiten) passte deshalb je
  nach Seitenbreite nicht, und `_forced` fiel weg, wenn die Schätzung die Zeile für fast voll hielt. Jetzt: Platzhalter immer vierstellig (`y0527`,
  Textlänge bleibt gleich → Klick-/Liqueszenz-Positionen stimmen), nach dem Zeichnen `clFixForcedPads` (`040-rendern-mit-abcjs.js`): Median dx/Dauer
  der Oberstimmen-Noten (Minimum wird von Vorzeichen verfälscht) gegen den natürlichen Abstand (`clNaturalSpacing`, 240 px je Ganze), Sekante auf
  1/Abstand, bis 4 Neuzeichnungen. Geprüft mit absichtlich zu kleiner (149 → 834) und zu grosser (2980 → 935) Schätzung: Ziel ±3 % in 2–3 Durchgängen.
  Volle Zeilen (abcjs staucht) bekommen Platzhalter 1.
  **Build 480 (Nachtrag, Meldung «Ecce virgo»):** Die **letzte** Zeile eines Abschnitts streckt abcjs ohne Angabe ab 66 % Füllung – das war ein zweiter,
  getrennter Fall (kein fester Umbruch). Jetzt `%%stretchlast false` im Kopf (`clGabcToAbc`); geprüft: 46 → 30 px je Achtel (natürlicher Abstand).

- **Zeichenfläche bei mehreren Abschnitten (Build 481, 19.12.2026, Meldung Matthias):** `#greg-svg-wrap` wandert als aktive Fläche in die
  Abschnitts-Boxen. `gregRenderAllSections` entfernte Boxen, deren Abschnitts-ID im neuen Stück fehlt – samt der Fläche darin (Stück A mit
  Abschnitten öffnen, dann Stück B mit anderen IDs: B leer, beim nächsten Öffnen Absturz in `gregEnableMultiSection`). Regel: die Fläche nie
  mit einer Box entfernen, sondern vorher in `#greg-svg-original-slot` parken (`gregParkSvgWrap`); `gregEnsureSvgWrap` legt sie notfalls neu an.
  **Lehre zum Build-Erhöhen:** `NOTATOR_BUILD_ID` steht in `190-autosave.js` zweimal (Konstante und Suchmuster der Update-Prüfung) –
  nur die Zeile `const NOTATOR_BUILD_ID = '…'` ersetzen (ein `sed` auf das Muster hatte in Build 473 den Update-Hinweis abgeschaltet).

- **Ansicht «Üben» und Tonhöhe (Build 528, 01.01.2027, Auftrag Matthias):** Der Planer zeigt Notator in einem Rahmen gleicher Herkunft – localStorage **und** sessionStorage
  sind gemeinsam. Darum `window._ntUeben` (1-start/020): keine Sicherung, kein Wiederherstellen, keine Bibliothekskopie, eigene Anzeigegrösse (`notatorUebenScale`). Neue
  Startroutinen, die speichern oder nachfragen, müssen den Schalter beachten (`tests/ueben.test.js` prüft es). Tonhöhe: `ntChoralTon()` verschiebt nur die Spieltöne (`tune.choral`
  in `ntPlayRun`); Vorgabe im Choral 0, in «Üben» wie die Orgelfassung (nächste Lage, −6 … +5). `ntPlayNeu()` startet an derselben Stelle neu. Gemeinsame Adresse: `caches.keys()` liefert auch
  die Caches von Planer und Gesangs-App – nie pauschal löschen. Zurückgestellt (Entscheid Matthias): Mitlesen ohne Ton, Üben-Liste, Suche im Gesangstext.

- **Dateiname bei `#drive=…&song=…` (Build 482, 21.12.2026, Meldung Matthias):** Der Schola-Planer öffnet Stücke mit `#drive=ID&song=<Registername>`. `ntOpenSongDriveFirst` nahm `song=` als Dateinamen; Speichern benannte die Drive-Datei dann um (Kyrie 1, Sanctus, Agnus hiessen alle «Messe XVII.notator», Abgleich im Planer verwechselte sie). Jetzt wird der Name per `files.get` aus Drive gelesen (Fallback: alter Weg). Schon umbenannte Dateien müssen von Hand zurückbenannt werden (Bibliothek ✎ oder Drive).

- **Vorzeichnung aus der Melodie (Build 484, 21.12.2026, Meldung Matthias, Credo III):** `clBaseKeyFifths` las nur den Schlüssel (cb → 1♭).
  GregoBase setzt das b oft vor jede Note («u(gxg)num», c3) – Credo III wurde F lydisch → nach D transponiert 3♯ mit aufgelösten gis.
  Jetzt mit `parsed`: b-Stufe mind. 3-mal als b und mehr als doppelt so oft wie h → 1♭ (umgekehrt → keine), sonst Schlüssel. Bewusst
  nicht «einfache Mehrheit»: ein einzelnes b im 1. Modus machte D dorisch zu D äolisch und änderte auch Akkorde weit weg davon
  (Begleitsatz-Schnappschuss modus1). Gilt für Grundton-Auswahl und Satz (`050`, `030`). Wie viele bestehende Stücke dadurch eine
  andere Vorzeichnung/Harmonisierung bekommen, ist nicht gemessen (nur Stücke mit vielen b und c-/f-Schlüssel ohne b).

- **Tablet startet in «Ansehen» (Build 485, 22.12.2026, Meldung Matthias):** Über 700 px galt das Tablet als PC und startete in «Details»: hochkant
  (800 px) blieben den Noten 422 px Breite, darüber 450 px Werkzeugleiste. `ntIsTablet()` = kein Handy + `(pointer: coarse)` (PC mit Touchbildschirm
  zählt nicht). Nur der **Start** und das Laden sind wie am Handy (`ntStartsInView()`), das Layout bleibt das vom PC (Seitenansicht, Leisten).
  Nur mit emulierten Tablets geprüft (800 × 1280 und 1280 × 800), nicht auf Matthias' Gerät.

- **Kopfzeile (Build 486, 22.12.2026, Meldung Matthias):** Spalten `1fr auto 1fr` mit `min-width:0` lassen den Inhalt rechts überlaufen – der Netzstatus lag
  unter «Orgel». Jetzt rechts `minmax(max-content,1fr)`, der Titel gibt nach. Klassenname `on` am Netzstatus kollidierte mit `.b.on` (aktiver Knopf, braun):
  deshalb `.b.nt-net.on`. Neue Knöpfe in der Kopfzeile mit `tests/kopfzeile.test.js` prüfen (320–1280 px, mit «Installieren»).

- **Start bei langsamem Laden (Build 498, 26.12.2026, Meldung Matthias, Tablet, Link aus dem Terminplan):** Die Startroutine lief 500 ms nach dem **zweiten** Skriptblock, ruft aber
  Funktionen aus dem vierten auf (`ntPinchZoom`). War die 1.7 MB grosse Seite dann noch nicht ganz da, brach sie ab: leerer Editor mit allen Leisten, kein Modus aktiv, `#song=`/`#drive=`/`#n=` ignoriert.
  Erkennungsmerkmal im Screenshot: keiner der Knöpfe «Ansehen/Bearbeiten/Details» ist hervorgehoben. Regel: Startroutinen auf oberster Ebene nie mit blossem `setTimeout`, sondern mit `ntNachLaden(fn, ms)`.
  Test `tests/langsam-laden.test.js` liefert die Seite mit Pausen zwischen den Skriptblöcken aus. Nur emuliert geprüft, nicht auf dem Tablet.

- **Episema und Rauten (Build 499, 26.12.2026, Meldung Matthias, Hodie Christus natus est):** Eingelesene Einträge tragen in `pitches` nur Kleinbuchstaben, die Form steht in `notes`; das Notenfenster
  löscht `notes` beim Übernehmen. Der Climacus-Export verliess sich auf die Schreibweise → «jvih» = Virga + Clivis. Jetzt erzwingt `buildSingleNeumeGABC` die Rauten (`rc`), und das Feld «Töne» zeigt sie. Jeder Neumentyp liefert dort nur
  noch die Noten; Episem, Iktus, Mora kommen einheitlich dazu. Neues Feld `episemaNotes` (Notennummern); ältere Dateien mit `episema`/`episemaPos` liest `gregEpisemaNotes` in der bisher **gezeichneten** Lage (beim Climacus war `episemaPos` immer
  wirkungslos: letzte Note). Alt/neu über 2112 Kombinationen verglichen: Unterschied nur beim Iktus, der vorher bei Climacus, Scandicus, 4-Ton-Neumen usw. still wegfiel. **Offen:** Der Iktus sitzt nach dem Bearbeiten immer auf der letzten Note der Neume.
- **Beschriftungen beim Umbruch (Build 499, 26.12.2026, Entscheid Matthias, Kyrie VIII):** ij., iij., Ps., Ant., ℣. usw. gehen in der Orgel bei jedem Zeilen- und Seitenumbruch **mit auf die neue Zeile**. Das ersetzt den Wunsch vom 23.10.2026 (ij./iij. am Ende
  der vorigen Zeile). Kurze Beschriftung mit Nummer («Ps. 94.») zählt mit; Text wie «℟. Roráte.» bleibt ein eigener Block vor dem Umbruch (Build 464). Im Choral stehen ij./iij. **unter** dem Strich weiter dort; steht die Beschriftung nach dem Strich,
  setzt «Zeilenumbruch davor» den Umbruch vor sie.

- **Modus V/VI: Vorzeichnung und Halbschluss (Build 500, 26.12.2026, Meldung Matthias, Gloria VIII):** Kommt die b/h-Stufe in der Melodie gar nicht vor, galt der Schlüssel (kein b) → lydisch, in D 3♯, während der Satz selbst b verwendet und jedes gis
  auflöste. `clBaseKeyFifths`: Finalis F, kein anderer Modus angegeben, kein h oder mehr b als h → 1♭. Halbschluss (`CL_HALB`, `halfClose` in `clHarmonize`): Regeln und NOH-Auszählung in `docs/begleitsatz-regelwerk.md`, Abschnitt 12. Nur Modus V/VI – für andere Modi fehlt eine Auszählung.
  Dafür ist die NOH-Messe VIII (Drive, `NOH_1196`–`1199`) eine gute Vorlage: gleiche Tonart D wie Matthias' Orgelfassung von Kyrie und Gloria. An der Orgel noch nicht angehört.

- **Strophen mit Kehrvers (Build 501, 26.12.2026, Wunsch Matthias, Puer natus in Bethlehem):** Der Kehrvers gehört zur Vorlage; die Strophentexte im Dialog stehen ohne ihn (samt Kehrvers eingefügter Text wird angenommen). Die Wahl steht an der ersten
  Kehrvers-Note (`vsRef: {m: 'full'|'short', t}`), «kein Kehrvers» als `vsRef: false` an der ersten Note. Kurzform bei «Text untereinander»: eigener Eintrag `textonly` mit `vsShort` nach der letzten Strophennote, Export als `|℟. In cordis.|…()` (erste Zeile leer).
  abcjs zeichnet keinen Liedtext unter Platzhaltern (`y`) – die Orgel setzt die Kurzform als Anmerkung (`CL_MARK_VTX`) und richtet sie nach dem Zeichnen auf die Strophenzeilen aus. **«a-do-ré-mus»:** Strophe 1 kam aus GregoBase (ad-o-), die weiteren aus der
  automatischen Trennung (a-do-); jetzt gilt für gleiche Wörter die Trennung der 1. Strophe (`gregVsKnown`), der Kehrvers wird kopiert. Die allgemeine Trennregel für Vorsilben ist unverändert.
  Automatische Erkennung ohne ℟ nur, wenn der Text nach einem Doppelstrich in allen Strophen gleich ist. Die Orgel-Textzeile zeigt «R/.» jetzt als ℟; die Anker für Akkorde und Umbrüche rechnen weiter mit «R/.».

- **Akkordart (Build 502, 26.12.2026, Entscheid Matthias, Sanctus VIII):** `x.k` in der Akkordvorgabe (`CL_KINDS`), Regeln in `docs/begleitsatz-regelwerk.md`, Abschnitt 13. Die Art gilt für den ganzen Abschnitt; soll sie erst ab einer bestimmten Note gelten, dort zuerst «Neuer Akkord ab dieser Note». Von Hand gewählt, nie automatisch.

- **Psalmton-Assistent und Kopffelder (Build 503, 26.12.2026, Entscheid Matthias):** Von Hand Gesetztes nie überschreiben (`ntPtKeepHeader`). Ob eine Annotation vom Assistenten stammt, zeigt die «mode:»-Zeile (`gregHdrExtra`), die nur ein Import setzt; Schlüssel und Drop Cap haben Vorgabewerte, dort merkt sich `window._ntHdrUser` die Änderung von Hand (nicht über ein Neuladen hinweg).

- **Akkordvorgaben sind unabhängig (Build 504, 26.12.2026, Entscheid Matthias, Tui sunt caeli):** Die Optimierung läuft über das ganze Stück; eine Vorgabe verschob deshalb auch weit entfernte Akkorde («or-» auf d-Moll → «Tu-» ebenfalls). Jetzt zwei Durchgänge: zuerst ohne Vorgaben und ohne eigene
  Akkordwechsel (`teile({})`), dann mit – jeder Abschnitt ohne eigene Akkordwahl ist auf seinen Akkord aus dem ersten Durchgang festgelegt (`seg.pin`). Ausweichen dürfen nur Lage (+5), Stimmen (+1.5/2.5) und ein Vorhalt/Septakkord zum Dreiklang auf demselben Grundton (+2). Der Satz ohne Vorgaben ist unverändert.
  Neue Regeln für die Automatik wirken damit weiterhin auch in Stücken mit Vorgaben. Test: jede mögliche Einzelvorgabe in allen Testfällen (`tests/begleitsatz.test.js`).

- **«jvv» und Mitlesen im Choral (Build 506, 26.12.2026, Meldung Matthias, Dies sanctificatus):** exsurge liest «jvv»/«jsss» als zwei/drei Noten, `clParseGabc` las nur eine – falsche Dauer in Orgelfassung und Wiedergabe; «jvjv» war richtig, deshalb fiel es im Nachbau nicht auf (immer die GregoBase-Schreibweise prüfen).
  Mitlesen: `ev.src/srcN` = Nummer der gedruckten Note(n); im Bild zeichnet exsurge je Note genau ein `<use>` (`ntChoralNoteEls`; beim Porrectus ist das zweite `#None`). An allen 64 Stücken des Testsets stimmt die Anzahl; weicht sie ab, wird nichts markiert. Der Klang selbst ist nur mit Attrappen geprüft.

- **Überzählige Silben in Hymnen (Build 507, 26.12.2026, Meldung Matthias, Jesu Redemptor omnium):** Ambrosianische Hymnen haben 4 × 8 Silben; Vokal (oder Vokal + m) am Wortende vor Vokal oder h zählt im Versmass nicht (Elision, «hypermetrische Silbe»). Die Drucke setzen ihn kursiv **mit** eigener Note.
  Laut Liber Usualis («Hypermetric Syllables in the Hymns», Dekret der Ritenkongregation vom 14.5.1915; zitiert nach Forum MusicaSacra, nicht im Buch nachgesehen) ist beides erlaubt: auf eigener Note singen oder verschlucken. Matthias verschluckt (Noten im Druck eingekreist).
  Eingabe «(e)», gespeichert «_e_» in der Silbe der nächsten Note («t_e_ o»), GregoBase «t{<e>e</e>}(g)». Mit eigener Note singen: Klammern in Strophe 1 entfernen bzw. Layout «eigene Noten» und die Note von Hand ergänzen. In der Orgel-Textzeile steht der Vokal nicht kursiv (abcjs kennt keine Auszeichnung im Liedtext).

- **Kurzform und Umbrüche der Strophen (Build 509, 26.12.2026, Entscheid Matthias, Puer natus):** Die Kurzform steht **nach** dem Doppelstrich (`gregVsShortAt`; ältere Stände richtet `gregVsShortFix` beim Laden). **Bei eigenen Noten folgen die Strophen fortlaufend** (Entscheid 26.12.2026); Schalter «Jede Strophe auf neuer Zeile» (`vsNl`, Vorgabe aus).
  Umbrüche der Vorlage gelten nur für «Text untereinander»: beim Wechsel auf eigene Noten merkt sie sich die folgende Note (`vsLb`), beim Zurückwechseln stehen sie wieder da. Danach von Hand gesetzte bleiben (`vsOwn` an der ersten Note). Passt eine Strophe nicht auf eine Zeile, bricht exsurge nach Breite um, auch mitten im Wort.
  `clFinalis` nimmt bei einer Kurzform am Schluss den letzten Ton des Kehrverses – sonst wurde Puer natus als E phrygisch begleitet.

- **Kompakter Kehrvers, Strophennummern, Notizen (Build 510, 26.12.2026, Wünsche Matthias, Puer natus):** Die Kurzform steht bei «Text untereinander» in `verses` der **ersten Kehrvers-Note** («R/. {I}n|R/. {I}n cordis.»); das ersetzt den eigenen Eintrag `vsShort` aus Build 501/509
  (`gregVsShortFix` stellt um). Erkennungsregel überall gleich, `gregVsShortRow`: alle weiteren Zeilen gleich, beginnen wie die Silbe und sind länger. exsurge: Kurzformen verschieben die Folgenoten nicht, der Rest des Kehrverses bleibt in Zeile 1. Orgel: Anmerkung `CL_MARK_VTR` unter der Silbe, da abcjs sonst die Notenabstände dehnt.
  Umbruch vor dem Kehrvers fällt beim Umstellen weg (`vsLb`, `vsShr`), von Hand gesetzte bleiben. **Eigene Noten, fortlaufend:** Doppelstrich nach der Kurzform (Entscheid 26.12.2026); exsurge kennt für Text ohne Noten keine Breite – der zweite Strich stand über dem Text (`_ntAfterText`).
  **Strophennummern je Notenzeile:** entstehen erst beim Zeichnen (`ntLineNumbers` in exsurge, `vNrU` in der Orgel), nie im GABC-Text; nur wenn die Strophen Nummern tragen; Kopffeld `notator-verse-numbers: off` schaltet ab.
  **Notizen:** unsichtbare Fläche `.greg-comment-hit` fängt alle Zeiger-Ereignisse ab. `touch-action` allein genügt bei einem SVG-Rechteck nicht (schneller Zug mit dem Finger kam nicht an) – `touchstart` muss `preventDefault` aufrufen. Gestaltung in `rich`/`al` (`132-notiz-editor.js`), `text` bleibt reiner Text für ältere Fassungen.
  Nur mit emuliertem Touch geprüft, nicht auf Matthias' Geräten.

- **Wiedergabe der Orgel (Build 511, 26.12.2026, Meldung Matthias «Bassnoten fehlen oder versetzt»):** Drei getrennte Ursachen. (1) abcjs spielt jede Klangdatei nur einmal ab; die FluidR3-Dateien sind 3.16 s lang, Unterstimmen werden oft länger gehalten → Stille. Jetzt `085-klang.js`: gehaltener Teil
  als Schleife (`ntLoopPrep`, Schleifenende nach bester Übereinstimmung, überblendet), Töne laufend eingeplant, Markierung nach derselben Uhr. (2) Für mehrere Strophen wurde das ausgeschriebene Stück **neu harmonisiert**: bei Puer natus 32 von 48 Melodienoten je Strophe mit anderer Begleitung als gedruckt, Akkordvorgaben
  galten nur in der 1. Strophe. Regel: Die Wiedergabe nimmt immer das gedruckte Modell (`ntPlaySeq` aus `clBuild().models`), Wiederholungen nur als Reihenfolge (`ntPlayOrder`). (3) «Orgel – sanft»: Aufnahme F2–G2 fällt nach 0.8 s um 14 dB ab (`NT_SANFT_ERSATZ`). Lehre: Die Notenfolge von abcjs war immer richtig –
  bei «Ton fehlt» auch Dateilänge und Pegel prüfen (`raw.githubusercontent.com/paulrosen/midi-js-soundfonts/gh-pages/…` ist in der Cloud-Umgebung erreichbar). Pegel und Notenfolge gemessen, nicht angehört.

- **Credo I, Modus IV (Build 514, 26.12.2026, Meldung Matthias):** Einzelne b ergeben bei Finalis E keine Vorzeichnung (die Regel aus Build 484 machte «E lokrisch» daraus). Regeln und NOH-Auszählung in `docs/begleitsatz-regelwerk.md`, Abschnitt 14. Die NOH ist selbst nicht einheitlich: Credo I 2♯, Credo II 1♯.
  Die Vorzeichnung allein genügte nicht: Danach schlossen viele Phrasen auf fis-Moll/A-Dur, was in der NOH nie vorkommt. **Lehre:** Psalmton-Erkennung («zwei Phrasen rezitieren») braucht einen Anteil – im langen Credo II lief sonst das ganze Stück als Psalmton (jetzt mindestens jede fünfte Phrase).

- **Gehäufte Episemata (Build 526, 01.01.2027, Meldung Matthias, Vidérunt omnes):** exsurge verteilt «fhg___» rückwärts auf so viele Noten, wie «_» stehen (bis zur letzten Trennung «/», «!», Leerzeichen); `clParseGabc` las sie nur an der letzten Note. Notators Export behält diese Schreibweise (`gabcSuf`), anders als bei der Mora («ed..» → «e.d.»).
  **Offen:** «gfe..» verliert beim Einlesen einen Mora-Punkt («gf/e.»), weil exsurge dort zwei Neumen bildet und der Import nur innerhalb einer Neume zurückverteilt.

- **Zeilenwechsel ≠ Akkordwechsel (Build 538, 02.01.2027, Entscheid Matthias, Victimae paschali):** Der Begleitsatz darf nie von Zeilen oder Blattbreite abhängen (`tests/begleitsatz.test.js` prüft jeden Fall bei vier Breiten). `nt._seg` ist der ganze Akkord (Menü, Wiedergabe, Strophen),
  `nt._low` der je Zeile gezeichnete Teil (Notenbild, MusicXML) – beim Zeichnen nie `_seg.notes[0]` verwenden. Ausnahme: Stücke mit Akkordvorgaben nach laufender Nummer (`0:12`) zählen wie früher. Regelwerk, Abschnitt 20.

- **Modus III/IV auf H (Build 537, 01.01.2027, Meldung Matthias, Kyrie XVIII):** Die Vorzeichnung ohne fis ist gewollt (NOH Kyrie XV auf Fis: 1♯). **Lehre:** erst die NOH ansehen, dann die Tonart «korrigieren» – die naheliegende Vermutung «2♯» war falsch. Regelwerk, Abschnitt 19.
- **Text ohne Noten im Choral (Build 537):** exsurge zentriert jeden Text am Vokal über seiner Notation, auch ohne Note; nach einem Trennstrich lag der Anfang deshalb links davon. Patch in `positionNotationElement`. Text **unter** dem Strich («Repetitur.(::)») bleibt zentriert.

- **Grundton ≠ letzte Note (Build 536, 01.01.2027, Meldung Matthias, Nos autem):** Viele Introiten enden mit Psalmton oder wiederholtem Anfang; bei 42 % war der Grundton falsch und damit der ganze Satz. Auszählung und Regel: `docs/begleitsatz-regelwerk.md`, Abschnitt 18. **Lehre:** Bei «Akkorde passen nicht» zuerst die Zeile «transponiert X → Y» ansehen – stimmt X mit der Finalis des Modus überein?
  `targetPc` und `chordOverrides` sind relativ zum Grundton gespeichert: Wer `clFinalis` ändert, muss sie umrechnen (`clFinalMigrate`, auch in `ntRecDiff`). Korpus für solche Messungen: `github.com/bacor/gregobasecorpus` (SQL-Abzug 2019, CC0; Spalten `mode`, `office-part`, `gabc`), in der Cloud-Umgebung per git erreichbar.

- **Strophen mit Nummer unter dem Strich (Build 535, 01.01.2027, Meldung Matthias, Vexilla Regis):** «2.(::) Quae» wird als `special «2.»`, `divisio «::»`, Note eingelesen; der Export (`gregEntriesToBody`) dreht das um, das Notenbild sieht also richtig aus. Wer mit `gregEntries` arbeitet, muss mit **beiden** Reihenfolgen rechnen. Der Assistent stellt sie beim Öffnen um (`gregVerseNrOrder`, GABC bleibt gleich).
  Eine gespeicherte Vorlage (`vsTpl`) kann ohne ihren Doppelstrich enden – `gregVerseOwnApply` nimmt ihn dazu. Beim Übernehmen entstehen alle Strophen neu aus der Vorlage: Alles, was an den alten Noten hängt (`pb` usw.), muss ausdrücklich mitgenommen werden.

- **Beschriftung am Zeilenende im Choral (Build 534, 01.01.2027, Meldung Matthias, De ore leonis):** «V/.(::)» ist für exsurge Text **des Trennstrichs** – er blieb mit ihm am Zeilenende. Der Umbruch entsteht erst beim Zeichnen, deshalb auch die Lösung dort (`ntCarryIndex`, `_layoutChantLinesOnce` in exsurge): Zeile ohne die Beschriftung neu setzen, sie am Anfang der nächsten zeichnen (`_ntLbl`, wie die Strophennummern). GABC und Einträge bleiben unverändert.
  Gilt für ℣ ℟ A/ Ps. Vs. Ant.; ij./iij. und «*» **unter** einem Strich bleiben dort (Entscheid Build 499). Steht die Beschriftung nach dem Strich («(::) ij.()»), geht sie immer mit. Die versteckten Silben liegen in `n._ntLyr`: `notation.lyrics` eines Trennstrichs kann nach dem Setzen leer sein.

- **Akkordwechsel ohne Wirkung, Text ohne Noten (Build 533, 01.01.2027, Meldungen Matthias, Attende Domine / Parce Domine):** (1) Eine Achtel vor einer längeren Note wird nachträglich dem vorigen Akkord zugeschlagen; `_autoBoundary` blieb dabei `true`, das Menü löschte deshalb nur eine Vorgabe, die es nicht gab. Regel: Wer die Einteilung nachträglich ändert, muss die Marken der Note mitführen.
  Auch danach wählt die Automatik oft denselben Akkord (214 von 542 Stellen) und bindet ihn an – deshalb öffnet sich das Menü wieder (`clChordMenuAgain`). Die Automatik selbst ist unverändert, sonst änderten sich gespeicherte Stücke.
  (2) abcjs liest «"@0,0» + «3x…» als «@0,03»: zwischen Lage und Text immer ein Trennzeichen (`CL_MARK_…`). (3) Der Platzhalter `y<n>` eines Texts wird in vollen Zeilen mitgestaucht; `clFixFreeText` misst und stellt nach.

- **Antiphon mit Versen (Build 532, 01.01.2027, Meldung Matthias, Lumen ad revelationem):** `172-antiphon-mit-versen.js`. Der Strophen-Assistent passt nur für gleich viele Silben auf dieselben Noten; Psalm- und Canticumverse sind verschieden lang. Rubrik (NOH S. 68, Graduale): «Deinde repetitur tota Antiphona Lumen, quæ similiter repetitur post quemlibet versum» –
  das Stichwort meint immer die ganze Antiphon. Erkennung `ntAntSeg` am Wortlaut (Wortanfang der Antiphon, mit Noten auch gleiche Töne), dieselbe Funktion für Einträge und GABC. Wiedergabe nur als Reihenfolge (`ntAntPlan`), nie neu harmonisiert; nicht bei Schlüsselwechsel, nicht bei «Text untereinander», nicht wenn Antiphon und Verse in verschiedenen Abschnitten stehen.
  **Ursache der falschen Lage in der Orgel:** Die Regel «ein Wort mit Punkt, höchstens 5 Buchstaben = Beschriftung» (Build 478) traf auch «Lumen.». Jetzt ab drei Buchstaben nur bekannte Abkürzungen (`CL_LABEL_RE`) oder Kursives. **Offen:** Ausgeschriebene Wiederholungen der Antiphon werden einzeln harmonisiert und klingen verschieden (Lumen: 3 Fassungen bei 6 Antiphonen).

- **GregoBase-Kopf ist uneinheitlich (Build 530, 01.01.2027):** Viele Stücke haben nur `mode:`, manche zusätzlich eigene `annotation:`-Zeilen («Comm.», «7.», auch «Intr. 6to.»). `gregMapGregoBaseHeaderFields` ergänzt den Modus deshalb nur, wenn `gregAnnHasMode` ihn nicht findet.

- **Asteriskus ist keine Pause (Build 529, 01.01.2027, Frage Matthias, Cogitationes):** Er zeigt den Einsatz des Chors an, Pausen stehen in den Strichen. Die NOH setzt am «\*» der Intonation meist einen Strich, weil dort meist auch im Choral einer steht, aber nicht immer. Deshalb Schalter je Stück, Vorgabe aus
  (`clState.starBar`; Belege und Auszählung: `docs/begleitsatz-regelwerk.md`, Abschnitt 16). Nachträglich eingefügte Ereignisse in `clParseGabc` dürfen `rawNotes`/`src` nicht verschieben (Mitlesen im Choral).

- **Modus I mit Psalmversen: dorisch (Build 541, 02.01.2027, Pueri Hebraeorum I und II):** Jeder Vers bringt ein b in der Mediante; acht Verse ergaben «klare Mehrheit» (Build 484) und damit 4♭ statt 3♭. Zählt jetzt nicht, wenn die Antiphon selbst keine b/h-Stufe hat und ein Stichwort
  nach den Versen steht (`clIsD1Psalm`). NOH-Rubrik dort: «Omnes versiculi incipiendi sunt in chorda tenoris» – nur der 1. Vers hat die Intonation.

- **Modus II ohne h: 1♭ (Build 531, 01.01.2027, Meldung Matthias, Sanctus XII):** auf Fis 3♯ statt 4♯, wie die NOH. Gilt nur mit angegebenem Modus 2 und Finalis D; im Modus I notiert die NOH fast immer dorisch (19 von 20), dort nichts ändern. Auszählung: `docs/begleitsatz-regelwerk.md`, Abschnitt 17.
  Die NOH-Blätter zu einem Stück findet man über die Nummer in `noh/data.js` (Drive-Titel `NOH_<Nummer>_…`). GABC ohne GregoBase-Zugang: CC0-Abzug `github.com/bacor/gregobasecorpus` (Stand 2019; Akzente und Trennung weichen vom heutigen GregoBase ab).

- **Schutz fremder Stücke (Build 488, 23.12.2026):** `src/js/2-choral/232-eigene-ablage.js`. Massgebend ist der Eigentümer (`ownedByMe`), nicht die
  Schreibberechtigung – ein Mitleser mit Schreibfreigabe hätte sonst Originale ersetzt. Fehlt `ownedByMe` (z. B. geteilte Ablagen), gilt die Datei als
  fremd. Das Konto kommt je Token aus `about`, nicht aus dem Hinweis im localStorage (der kann noch das vorige Konto nennen). Uploads desselben
  Eintrags laufen nacheinander (`_gdPushing`): Der Netz-Abgleich startete sonst parallel zum Speichern und legte eine zweite Datei an. Der Schutz gilt
  **in der App**; hart ist er nur zusammen mit der Drive-Freigabe als «Betrachter». Nur mit nachgebildetem Drive getestet
  (`tests/eigene-ablage.test.js`), noch nicht mit einem echten zweiten Google-Konto. «Frühere Fassungen» nutzt die Drive-Versionen (rund 30 Tage).

- **KI-Proxy (Build 489, 23.12.2026):** Einrichtung und Betrieb in `docs/ki-proxy.md`. Der Proxy bekommt nie das Drive-Token, sondern ein eigenes mit
  `openid email` und `include_granted_scopes: false` (sonst erbt es den Drive-Zugriff). Das Token muss für Notators Client-ID ausgestellt sein, sonst
  könnte eine fremde App es wiederverwenden. Kostengrenze: höchsten Betrag in **einer** SQL-Anweisung prüfen und reservieren, danach berichtigen –
  «erst lesen, dann buchen» hielte bei gleichzeitigen Seiten nicht. Cloudflare KV taugt dafür nicht (verzögerte Lesewerte), darum D1.
  «PDF wählen» direkt nach der Anmeldung öffnen geht nicht: Der Browser verlangt für die Dateiauswahl einen eigenen Klick.
  Geprüft mit nachgebildetem Google/Anthropic und echtem Worker-Code. **Seit 27.12.2026 auf Cloudflare in Betrieb** (von Matthias im privaten Fenster geprüft); neue Personen: `docs/ki-proxy.md`.

- **Rezitation im Begleitsatz (Build 490, 23.12.2026):** Regeln in `docs/begleitsatz-regelwerk.md`, Abschnitt 11. Weniger Abschnitte heisst: Akkordvorgaben mitten in
  einer Rezitation verlören ihren Abschnitt – dort wird deshalb an jeder Note mit eigener Vorgabe weiterhin getrennt; Vorgaben mit laufender Nummer
  (`0:12`) schalten die neue Einteilung für das Stück ab. Verglichen mit Build 489: nur Stücke mit ≥ 5 gleichen Tönen in Folge ändern sich.

## 4c. Bereich «Klassisch» (Konzept 24.12.2026)

- **Konzept** (Claude-Dokument «Notator: Bereich «Klassisch» – Konzept»): dritter Reiter für Stücke, die es nur in moderner Notation gibt (z. B. Chor);
  eigenes Notenmodell, daraus Anzeige (abcjs), PDF, Wiedergabe, MusicXML. Etappen: 0 Machbarkeit, 1 Grundlage + MusicXML-Import, 2 Editor, 3 PDF lesen, 4 Chor.
- **PDF lesen klassisch:** Noten liest homr (freie Notenerkennung), die KI nur den Liedtext. Zweimal lesen (unverändert und geglättet: Gauss Sigma 3 bei
  3400 px Breite, Kontrast anheben, dann halbieren); was verschieden ist, wird markiert. Glätten füllt gerasterte Notenköpfe (Lauda Sion «Cantores», Benedictus),
  verliert aber teils Vorzeichen oder eine ganze Zeile (Christus vincit) – keine Fassung ist immer besser.
- **Testseite `klassisch-test/`** (Etappe 0, kein Teil der App, kein Build nötig): homrly = Browser-Fassung von homr, geprüft in Chrome am PC mit vier Blättern:
  fast gleiche Ergebnisse wie die Python-Fassung, 17–46 s je Lesung mit 2 Kernen. Tablet noch offen.
- **Modelle:** rund 160 MB, liegen nicht im Repo, sondern kommen von der homrly-Demoseite (Prüfsummen in `modelle.json`). homr hat die Modelle 566 in seinem Release schon
  durch 617 ersetzt (404) – vor Etappe 3 eine **eigene Ablage** einrichten. homrly liest 617 ohne Änderung (gleiche Wortlisten); die Prüfung am PC lief mit 617, live laufen 566.
- **IndexedDB statt Cache-Speicher** für die Modelle: `sw.js` löscht beim neuen Build alle fremden Caches derselben Origin.
- Mehrere Rechenkerne brauchen COOP/COEP; GitHub Pages sendet sie nicht, `klassisch-test/sw.js` ergänzt sie (nur in diesem Unterordner – in Notator selbst
  könnte COOP das Google-Anmeldefenster stören, vor Etappe 3 prüfen).
- homr-MusicXML: Stimmen je Takt ineinander verschränkt (`backup` nach jeder Note) – Verovio setzt das falsch, vorher je Stimme ordnen (`ordnen` in `app.js`).
  Jede Note trägt ihre Bildposition als Kommentar `imgpos: x, y` (ungefähr, bis ~80 px bei 1700 px Breite) – nützlich für die Silbenzuordnung.
  Wechselt die Besetzung auf der Seite, liest homr die Systeme einzeln hintereinander (Lauda Sion). Taktarten sind bei Stücken ohne Takt erfunden.
- **Umsetzung in der App (Build 491, 24.12.2026):**
  - **Eigenes Dokument neben dem Choral** (`kl`): eigener Stand, eigenes Rückgängig, eigene Sicherung (`notatorKlAutosave_v1`, `notatorKlRecovery_v1`). Die Datei ist eine `.notator` mit `kind: 'klassisch'`, leerem
    `entries: []` und dem Stück in `klassisch`; dadurch laufen Drive, Schutz fremder Stücke, Offline-Kopie und Teilen-Link unverändert. Drive-Dateien tragen `appProperties.kind`, damit die Bibliothek die Art kennt, ohne zu laden.
    Neue Stelle, die Stücke lädt: zuerst `klIsState(state)` prüfen. `klNorm` bereinigt alles, was von aussen kommt.
  - **Vorzeichen** sind im Modell klingend gespeichert (`a`), nicht als gedrucktes Zeichen; `klPartAbc` entscheidet, welche Zeichen stehen. Übergebundene Töne im neuen Takt ohne Zeichen – abcjs spielt sie trotzdem richtig.
  - **Zeilenumbruch** rechnet Notator selbst: einmal ohne Umbruch setzen, Taktbreiten messen, gleichmässig verteilen (`klBreakLines`). Das `wrap` von abcjs wurde nicht benutzt.
  - **abcjs-Eigenheiten:** Untertitel zählen als Zeile (Klasse `abcjs-l<N>` verschoben); Pausen in zweistimmigen Systemen setzt es weit weg, bis in den Text (`klTidy` rückt sie zurecht); stumme Stimmen (`voicesOff`) bleiben in der Tonfolge mit Lautstärke 0;
    `treble-8` wird eine Oktave höher geschrieben, als es klingt.
  - **Notenleser bleibt eine eigene Seite** (`klassisch-test/`, AGPL): Übergabe als MusicXML über `localStorage` (seit Build 508 `notatorKlBlatt_<Nummer>` an genau einen neuen Tab, siehe unten), unsichere Noten über das Attribut `color`. So bleiben Lizenz, COOP/COEP und 160 MB Modelle ausserhalb der App.
  - Offen: Klammern «1./2. Mal», Orgel- oder Basssystem. Tablet und Handy hat Matthias geprüft (27.12.2026): alles in Ordnung; das Lesen von Blättern braucht einen starken PC, das ist so gewollt.
- **Notenleser, gemischte Seiten (Build 493, 24.12.2026, Meldung Matthias «nur 6 Seiten», «Heute ist uns der Heiland geboren»):** Die Seitengrenze war fest gesetzt, kein Lesefehler. Am Blatt gefunden: Bei wechselnder
  Besetzung hängt homr alle Systeme in einer Stimme hintereinander; `systemeOrdnen` (`klassisch-test/app.js`) legt Violin- und Bassschlüssel-System wieder zusammen (Schlüssel, Reihenfolge, Abstand). Bei verschieden vielen
  Taktstrichen oben/unten gelten nur jene, die laut Bildposition in beiden stehen (handschriftliche Striche fallen so weg). Fehlt ein System in einer von zwei Stimmen, wird nach der Höhe eingereiht. Grenzen: Brevis (Rezitationston)
  liest homr als ganze Note, oft mit falscher Tonhöhe. Zeitbedarf in der Cloud-Umgebung (2 Kerne) knapp 2 min je Seite, auf dem PC von Matthias deutlich weniger.
- **Textspuren (Build 494, 24.12.2026, Auftrag Matthias):** Vergleich: MuseScore und Dorico binden den Text an Stimme und Strophe und setzen ihn über oder unter das System; LilyPond richtet ganze Textzeilen über/unter einem System aus.
  Bekannte Lücken bei MuseScore laut Forum: Lage nur je Strophe statt je Stimme, kein automatisches Zentrieren zwischen den Systemen. Notator: Spur = Stimme + Strophe, Lage je Spur (`sc.tx['v.k'] = { at, it }`, `025-textspuren.js`), Vorgabe Mitte.
  **Technik:** abcjs kann nur «alles darunter» bzw. je Stimme darüber. Deshalb bekommt es nur Platzhalter für die Breite (w:-Zeile in 3-px-Schrift; bei linksbündigem Text eine Anmerkung rechts der Note, erkennbar an U+2060) – Notator entfernt sie
  und zeichnet Silben, Striche und Linien selbst. Platz: `%%sysstaffsep` (pt, je Abschnitt gleich) und `%%vskip` (px, je System); Bedarf wird nach dem Zeichnen gemessen und nötigenfalls neu gesetzt (`_klLay` merkt sich die Werte, daher meist ein Durchgang).
  Geprüft mit 42 Zufallsstücken aller Besetzungen: keine Überlappung mit Noten oder anderen Textzeilen. Grenze: Ein einzelner Takt mit sehr langem Text macht das Blatt breiter (nötigenfalls «unsichtbarer Strich» als Umbruchstelle).
  MusicXML kennt nur über/unter – «Mitte» und «unter dem oberen System» sind dort gleich.
- **Liedtext vom Blatt (Build 495, 24.12.2026, Auftrag Matthias):** Die KI schreibt nur nummerierte Textstreifen ab; welche Silbe zu welcher Note gehört, entscheidet die Geometrie (`085-liedtext-finden.js`, Ablauf `087-liedtext-lesen.js`).
  **Ablauf:** Der Lese-Worker gibt je System Linien und Notenköpfe zurück (`lage`), `orteSetzen` schreibt jeder MusicXML-Note `ort="System x"`; Seitenbild + `lage` liegen in der IndexedDB `notator-klassisch-blatt` (30 Tage), im Stück stehen `sc.blatt` und `e.xp = [Seite, System, x]`.
  Der KI-Aufruf läuft in Notator, nicht auf der Leser-Seite: dort stört COOP/COEP die Google-Anmeldung, und Schlüssel bleiben an einem Ort. Netzteil gemeinsam mit «PDF lesen» (`pgKiAnfrage`).
  **Lehren:** zuerst Grundlinien suchen, dann jeden Fleck der nächsten Zeile geben (sonst verlieren enge Strophenzeilen Buchstaben); 3×3-Weichzeichnen für gerasterte Schrift; x-Angaben des Lesemodells streuen ±30 px und sind nicht monoton –
  in Notenfolge auf die gefundenen Köpfe ausrichten (`kltAusrichten`), nie nach x sortieren; bei Akkorden den Mittelwert nehmen. Text links der ersten Note gehört meist zur weiterklingenden Rezitationsnote des vorigen Systems.
  **Geprüft** an 11 Seiten («Heute ist uns der Heiland geboren», Christus vincit, Jesu dulcis, Lauda Sion, Benedictus) mit von Hand abgeschriebenem Text **anstelle der KI-Antwort**: Zuordnung fast überall richtig; Fehler entstehen, wo der Notenleser
  Noten auslässt oder erfindet (Benedictus: unscharf, viele Silben verschoben). **Nicht geprüft:** echte KI-Antworten und echte Kosten (in der Umgebung kein API-Key; 1–2 Rappen je Seite sind geschätzt); vom KI-Proxy nur, dass seine Prüfung (`pruefen`) die Anfrage annimmt.
- **Notenleser schneller (Build 496, 25.12.2026, Meldung Matthias «Tablet und Handy praktisch nicht fertig»; sein PC: 33–38 s je Seite):** Gemessen in der Cloud-Umgebung (2 Kerne), Seite 1 von «Heute ist uns der Heiland geboren»: 141 → 46 s.
  - **Eine Lesung statt zwei.** Unsicher = kleinste Wahrscheinlichkeit von Wert, Tonhöhe, Vorzeichen < 0.6 (`UNSICHER` in `app.js`). Am Blatt geprüft: trifft die wirklich falschen Noten (v. a. Brevis = Rezitationston) besser als der Vergleich
    zweier Lesungen, der meist richtige Noten markierte. Systeme mit mittlerer Wahrscheinlichkeit < 0.8 werden geglättet nochmals gelesen (bessere gilt), ganze Seiten nur unter 0.72 (Benedictus).
  - **Decoder als Schleife im Netz** (`quelle/modelle/decoder_schleife.py`): homrly rief das Netz je Zeichen auf und kopierte jedes Mal rund 80 MB Zwischenspeicher hin und her; jetzt ein Aufruf je Notensystem, gleiche Zeichen (geprüft), halbe Zeit.
  - **8-Bit-Netze** (segnet, encoder): Bildpunkte 99.9 % gleich, 1.5–1.7-mal schneller, Download 82 MB. Kacheln ohne Tinte überspringen (10–40 %). Mehrere Helfer (`helfer.ts`) mit wenigen Threads: Der Decoder lässt sich kaum auf Threads verteilen.
    Gelu zusammenfassen brachte im Browser nichts.
  - **Grafikkarte (WebGPU, `helfer-gpu.js`)** für segnet/encoder mit halber Genauigkeit. **Nur mit Software-Grafikkarte (volle Genauigkeit) geprüft, nie auf einem echten Gerät.** Absicherung: Probe mit gezeichnetem Notensystem gegen Sollwerte (`probe.ts`), Zeitgrenze,
    Ausfall → Prozessor; nach zwei Abstürzen beim Vorbereiten bleibt sie aus (`notatorKlGpu`); Schalter unten auf der Seite.
  - **Erfundene Systeme:** ab 3 gelesenen Noten, aber fast keine Notenköpfe im Bild → weg (Christus vincit: 70 falsche Noten aus Titel und Handschrift). Köpfe im Bild und gelesene Noten stimmen sonst fast überein.
  - **Modelle:** eigene Ablage im Branch `modelle` (ohne gemeinsame Geschichte mit `main`, 131 MB, CC BY-SA 4.0), geholt über jsDelivr, ersatzweise raw.githubusercontent.com, fest auf einen Commit; bei neuen Modellen Commit in `modelle.json` **und** CSP (`klassisch-test/index.html`) ändern.
- **«Nur ein Bruchteil übernommen» (Build 496, Meldung Matthias):** Der grüne Hauptknopf übernahm nur die angezeigte Seite, «Alle Seiten» war ein Nebenknopf. Dazu blieb eine Seite ungetrennt (Doppelgriffe als eine Stimme), sobald ein einziger Dreiklang vorkam, und Seiten mit
  weniger Stimmen rutschten ins falsche System. Test zählt jetzt die Notenköpfe vor und nach der Übernahme (`klKoepfe`).
- **API-Key (Build 496):** `greg-api-key` ist ein Passwortfeld – vermutlich hat die Passwortverwaltung ein fremdes Passwort eingesetzt («invalid x-api-key», ohne dass je ein Key erfasst war; nicht belegt). Deshalb gilt nur, was mit «sk-» beginnt (`ntKeyOk`), und `autocomplete="new-password"`.
- **Protokoll (Build 496, Wunsch Matthias):** `088-protokoll.js`; `Notator-Protokoll.json` im Notator-Ordner (Drive), automatisch nur in Matthias' Ablage und nur mit gültiger Anmeldung (nie ein Google-Fenster), sonst per Knopf. Einträge: `lesen` (Gerät, Zeiten, je Seite Rohlesung als
  MusicXML, Wahrscheinlichkeiten, Lage), `uebernahme`, `liedtext` (Zeilen und KI-Antwort), `programmfehler`. **Vor Fehlersuche im Bereich «Klassisch» zuerst dieses Protokoll aus dem Drive lesen.**
- **Erstes Protokoll ausgewertet (Build 497, 25.12.2026; Lauf von Matthias am PC, «Heute ist uns der Heiland geboren»):** 7 Seiten in 38.6 s (davon 12.9 s Start) mit Grafikkarte (erster echter GPU-Lauf, Probe bestanden). Liedtext mit **echter KI**:
  34 Zeilen, Abweichungen vom Druck nur «EUTE» (Initiale H abgeschnitten) und «a-le» (al-le); Kosten 0.0485 USD, also rund 0.7 Rappen je Seite.
  - **Bild gegen Lesung (`quelle/breven.ts`):** Das Lesemodell rät Rezitationstöne (Brevis) oft falsch oder lässt sie aus. Der Kasten ist geometrisch eindeutig: zwei gleich hohe Striche im Abstand 1.3–2.1 Linienabstände, Balken je 0.4 über/unter der Mitte;
    Terz = 2.8 hoch mit dickem Mittelbalken, Quinte = durchgehende Striche. Liegt der Kasten zwischen zwei Linien, können Notenlinien wie Balken aussehen → muss zwischen den Strichen dunkler sein als daneben. 49 von 50 Kästen der 7 Seiten gefunden, der fehlende ist
    von Hand überschrieben; Höhen am Bild geprüft; kein Fehlfund auf vier anderen Blättern. Höhen aus der **Mitte** des Systems und dem mittleren Linienabstand der Seite rechnen (der gemessene obere Rand liegt oft 0.1–0.2 zu tief).
  - Notenkopf ohne gelesene Note → ergänzt (Viertel, unsicher); ab zwei Stellen wird das System geglättet nochmals gelesen. Köpfe auf grauem Grund (Schatten, Leuchtstift) zählen dabei nicht. Gelesene Note, weit und breit kein Kopf → weg.
  - Ein einzelnes falsches Bogenende macht Dutzende Noten zu Fortsetzungen und verschiebt den **Liedtext** der ganzen Zeile – deshalb Bögen je System paaren.
  - homrly: Die Zeichen nennen den geschriebenen Ton, die Oktave kommt allein vom Schlüssel (`clef_G2_8vb`).
  - Geprüft auf dem Prozessor in der Cloud-Umgebung; die neue Fassung lief noch nicht auf der Grafikkarte. Im Test ergeben 7 Seiten 276 Silben, 10 Noten ohne Silbe, meist Handschrift.
- **Zweites Protokoll ausgewertet (Build 505, 26.12.2026; gleiches Stück, PC, Build 498):** Rezitationstöne, «HEUTE» und fast alle Silben richtig. 59 s statt 39 s: Seite 7 brauchte 31.8 s, gerechnet wurde nur 3.4 s. Wahrscheinlich war der Tab im Hintergrund – pdf.js wartet
  beim Zeichnen auf `requestAnimationFrame`, das dort stillsteht (im Versuch nachgestellt: ohne rAF hängt das alte Zeichnen, das neue nicht; ob der Tab wirklich verdeckt war, ist nicht belegt – das Protokoll hält jetzt `verdeckt` und `rechnen` je Seite fest). Seither `intent: 'print'`, das ohne `requestAnimationFrame` zeichnet.
  - **Köpfe sind genauer als die Lesung:** Die Höhe der Notenköpfe weicht an 11 Seiten bei 1082 von 1090 Köpfen höchstens 0.2 Linienabstände vom gelesenen Ton ab; ab 0.4 Abweichung war fast immer die Lesung falsch. `berichtigen` (`quelle/breven.ts`) setzt deshalb Ton, x-Lage und fehlende
    Akkordtöne nach den Köpfen – nur auf Systemen, wo mindestens drei Viertel der Akkorde übereinstimmen (unscharfe Blätter bleiben unberührt).
  - x-Angaben des Lesemodells liegen teils über 10 Linienabstände daneben: beim Zuordnen wiegt gleiche Tonhöhe mehr als Nähe. Nicht zugeordnete Akkorde sind doppelt gelesen – ausser im anderen System der Akkolade steht dort ein Kopf ohne Gegenstück (Kopf unter Pfeil oder Gekritzel).
  - **Satz ohne Hälse** (Psalmodie): gefüllter Kopf ohne Hals = Viertel, egal was gelesen wurde. Dünne Hälse sind im Scan gestrichelt (Schwelle 190, Lücken bis 2 Bildpunkte). homrly merkt sich die Dauer eines Zeichens (`duration`) – beim Ändern des Werts zurücksetzen.
  - Vorzeichen gilt nur, wenn links vom Kopf ein senkrechter Strich ab 1.5 Linienabständen steht, sonst die Vorzeichnung. Einzelner Kopf in halslosem Doppelgriff-Satz ohne Gegenstück im anderen System = Handschrift, fällt weg (Hinweis: «heute» auf Seite 1 hat zwei solche Noten).
  - Entwickeln ohne Neulesen: Das Protokoll enthält jetzt `zeichen` (Rohlesung je System) – damit lassen sich `berichtigen`/`ergaenzen` in Node nachspielen.
- **Übergabe überspielte alle offenen Tabs (Build 508, 26.12.2026, Meldung Matthias):** Jeder Notator-Tab hörte auf `storage` und holte dieselbe Ablage ab; das Entfernen des Schlüssels kam zu spät. Nachgestellt: Choral-Tabs wechselten nach «Klassisch» (Choralstück blieb im Tab),
  gespeicherte klassische Stücke wurden ersetzt (Datei unverändert, `libId` gelöst), bei ungespeicherten kam die Rückfrage. Jetzt: je Übergabe eine Nummer, neuer Tab `#blatt=<Nummer>`, nur er liest `notatorKlBlatt_<Nummer>`. Kommt die Nummer in einem Tab mit offenem Stück an
  (installierte App kann ihr Fenster weiterbenutzen → `hashchange`), wird gefragt. **Regel: Stücke nie über `storage`/BroadcastChannel in offene Tabs laden**; Tests immer auch mit mehreren offenen Tabs. Tabs mit einer Fassung vor 508 reagieren noch auf einen Notenleser vor 508, bis sie neu geladen sind.
- **Notenleser im selben Tab (Build 512, 26.12.2026, Wunsch Matthias):** `klassisch-test/` läuft als iframe (`#kl-leser`), Austausch nur über `postMessage` (Ursprung **und** Quelle geprüft); allein geöffnet gilt weiter der Weg mit neuem Tab. Mehrere Rechenkerne im Rahmen ohne COOP/COEP
  für Notator: `Document-Isolation-Policy: isolate-and-credentialless` (setzt `klassisch-test/sw.js`; in Chrome geprüft: Rahmen isoliert, Notator nicht). Browser ohne diese Regel rechnen mit einem Kern.
  **Lehre:** Der isolierte Rahmen läuft in einem eigenen Prozess, dort geschriebenes `localStorage` war im Hauptfenster noch nicht da → «schon übernommen», nichts kam an. Nachgebildete Tests sahen das nicht, nur der echte Durchlauf. Das Blatt steht deshalb in der Meldung selbst.
- **Sicherheit der Lesung (Build 512, Meldung Matthias «Feier»):** Die Wahrscheinlichkeit des Lesemodells taugt nicht als Merkmal: 43 Markierungen auf richtigen Noten, der doppelt gelesene Bassakkord ohne. Jetzt urteilt `beurteilen` (`quelle/breven.ts`) am Bild (Kopf an genau dieser Höhe, Füllung, Kopf ohne Note, Kasten nicht gefunden).
  Ursache bei «Feier»: homr fasste vier Systeme zusammen; als Gegenstück galt ein Kopf der Nachbar-Akkolade (`partner` paart jetzt richtig). Notenlinien biegen sich am Zeilenende: Höhe nach den Linien **an dieser Stelle** messen (`linienBei`). Von Hand gezogene lange Striche neben der Note sind keine Vorzeichen.
  Alle 7 Seiten am Bild durchgesehen; andere Blätter nur mit den bisherigen Prüfungen.
- **Wiedergabe «Klassisch» (Build 512, Auftrag Matthias):** eigener Spielplan (`078-atem-und-spielplan.js`), nicht mehr das gezeichnete ABC. Rezitationston = Silben × ein Viertel (`sc.rz`, 100 %; Build 513, vorher 50 %); **alle Pausen gleich lang** (Vorgabe eine Viertel seit Build 519, vorher zwei) (`sc.pa`, Regler «Atempause», Build 513), auch mitten im Rezitationstext.
  Mit Taktart wird die Note gekürzt (Gewichte Satzende 1, «: ;» ¾, Komma ½, im Verhältnis zur Vorgabe 2), ohne Taktart kommt die Pause dazu. Von Hand: `e.br` 1 Atemzeichen, 2/3 kleine/grosse Divisio, 9 keine Pause; gilt für alle Stimmen. Vorgaben nach dem Anhören von Matthias («Heute ist uns der Heiland geboren»); mit Taktart noch nicht angehört.
- **Stimmen und Bereich (Build 516, 26.12.2026, Meldung Matthias, Antiphon «Heute ist uns der Heiland geboren»):** Matthias fand die Stimmwahl in der Werkzeugleiste nicht und konnte im selben System keine zweite Note setzen – der Klick darunter ersetzte die erste. Jetzt (`035-stimmen-und-bereich.js`): Zeile «Stimme» im Notenfenster
  (leere Stimmen gestrichelt); Klick über/unter eine Note setzt die Nachbarstimme, solange sie dort leer ist (`klFreeAt`), der höhere Ton steht immer in der oberen Stimme; erst danach ändert der Klick wieder die Tonhöhe. Lücken davor füllen unsichtbare Pausen (`hid`), `kl.cur.t` = Zeitpunkt statt nur Nummer.
  «▭ Bereich» wie im Choral, aber über alle Stimmen: Stellen sind `{p, m, t}` (Zeit im Takt, nicht Notennummer, weil die Stimmen verschieden viele Noten haben). Neue und wegfallende Noten tragen kurz die Marken `_n`/`_x`; so bleibt der Bereich auffindbar, wenn Takte geteilt oder neu verteilt werden.
  **Der Drive-Zugang der Sitzung kann Notator-Dateien nur lesen** (`canEdit: false`) – Vorschläge für ein Stück als neue Datei im Notator-Ordner ablegen, nicht als Änderung der bestehenden.
- **Striche und Seitengrenzen (Build 517, 27.12.2026, Meldung Matthias «Stammeltern | in himmlischen Se|gen»):** Jede eingelesene Seite wurde ein eigener Abschnitt – der beginnt immer auf neuer Zeile und endet mit Doppelstrich, auch mitten im Satz. Jetzt verbindet `klSeitenVereinen` gleiche Tonart/Taktart; bestehende Stücke werden **nicht** von selbst geändert (`klPartJoin`).
  Der Notenleser setzt in Psalmodie ohne Taktart auch am Systemende und bei von Hand gezogenen Strichen einen Taktstrich («den | Herrn», «ver- | herrlicht», «Se- | gen»), der nicht gedruckt ist. Von Hand entfernen: Strich anklicken. Seit Build 519 erkennt der Leser das selbst (siehe unten).
  **Verschobene Unterstimmen (gleiche Meldung):** Die Lesung hatte in Tenor und Bass eine Sechzehntellücke, der Import machte daraus eine unsichtbare Pause (`hid`) – für den Nutzer weder sicht- noch löschbar. `klRestReste` (in `klNorm`, also beim Laden) entfernt unsichtbare Pausen unter einem Achtel, wenn an ihrem Ende in keiner anderen Stimme etwas beginnt.
  **Zeilenfüllung:** `klBreakLines` teilt ohne Taktart jeden Takt, nicht nur überlange; Aufschläge: Satzzeichen 0.05, sonst 0.12, kurz vor/nach dem Strich +0.15, mitten im Wort 1.2.
- **Umbrüche und Seitenbild (Build 518, 27.12.2026, Meldung Matthias):** `ms.br` = Umbruch nach dem Takt, `e.lb` = Umbruch vor dieser Note mitten im Takt (je 1 = Zeile, 2 = Seite); steht die Note nach einer Änderung am Taktanfang, stellt `klLbNorm` auf `br` um. Die Art des Zeilenendes kommt immer aus `klLineEnd`, die Zeilenhöhen für PDF **und** Vorschau aus `klLineZones`.
  Seitenbild der drei Bereiche nachgemessen (1300/1600/800/412 px, 70/100/160 %): Blattfarbe, Lage, Griffe, Zoom gleich; Breite bei 100 %: Choral 812, Orgel 780, Klassisch 784 px. Gewollter Unterschied: Choral begrenzt das Blatt auf die Fensterbreite, Orgel und Klassisch lassen sich seitwärts schieben.
- **Striche am Bild prüfen (Build 519, 27.12.2026, Auftrag Matthias):** `gliederung` (`quelle/breven.ts`) sucht senkrechte Striche im Bild: ganz, halb, klein. Ein Strich gilt nur, wenn er in beiden Systemen der Akkolade steht (oder in einem sauber und im anderen
  überschrieben ist) – so fallen von Hand gezogene weg. `stricheSetzen` (`klassisch-test/app.js`) macht gelesene Taktstriche ohne Strich im Bild unsichtbar und setzt kleine/halbe als Divisio. Alle 7 Seiten von «Heute ist uns der Heiland geboren» am Bild verglichen; einzige bekannte
  Lücke: halber Strich unter Leuchtstift nach «Freude.» (Seite 1). Bereits übernommene Stücke ändern sich nicht. Zum Testen in der Cloud-Umgebung Seiten als PNG geben (pdf.js-CDN gesperrt).
- **Teilen-Link «Klassisch» (Build 519):** `xp`/`blatt` (Lage im gelesenen Blatt) bleiben draussen: 9400 → 3900 Zeichen. Der Empfänger hat das Blattbild ohnehin nicht. Am eigenen Stück ändert sich nichts.
- **Drei Chorblätter von Matthias (Build 520, 28.12.2026; Quem pastores, Mein Jesulein, Mater amabilis):** gelesen, übernommen und Note für Note am Blatt verglichen: 86, 121 und 253 Köpfe, keine Markierung mehr (vorher 4, 14, 0).
  - **Schlüssel:** Bei zwei Systemen setzte `systemeOrdnen` unten immer einen Bassschlüssel (das Lesemodell hatte richtig gelesen). Druckt ein Blatt den Schlüssel nur in der ersten Zeile, rät das Modell einen – `schluesselErben` prüft, ob am Zeilenanfang etwas gedruckt ist, und rechnet die Töne sonst auf den vorigen Schlüssel um.
  - **Unsicher:** «nur in einem System» und «einzeln» galten für Handschrift in halsloser Psalmodie und trafen im mehrstimmigen Satz richtige Noten – jetzt nur noch ohne Hals. Auf fotografierten (grauen) Seiten verwarf `ohneSchatten` echte Köpfe. «Wert unklar» entfällt, wenn der Takt aufgeht (`takteBestaetigen`).
    Zwei Köpfe unter 0.82 Linienabständen Entfernung sind schlecht getrennt: ihre Höhe darf eine Lesung nicht überschreiben. In Quem pastores fehlte eine Note ganz (a′ bei «Ab-sit», Ton nicht gelesen → Pause); sie wird jetzt nach dem Bild gesetzt.
  - **Drei Systeme:** Textlage ab drei Systemen nur «über/unter ihrem System» (`klSlot`). `%%sysstaffsep` gilt für alle Zwischenräume gleich; den Platz je Zeile und Zwischenraum schaffen unsichtbare Textzeilen (`lay.gp`, `"_…\\n…"`, 17 px je Zeile) an der **untersten** Stimme des Systems – an der oberen zählt abcjs nur eine Zeile.
  - **Akkorde und Lautstärke:** `e.ak`, `e.dy`. Die Lage bestimmt Notator (`klAngabenPlan`): Lautstärke dicht über den Noten, Akkorde darüber in einer Reihe; abcjs setzte Akkorde auf die Hälse. Die KI bekommt je System den Raum darüber mit nummerierten Notenköpfen und nennt nur die Nummer (`klAngabenBild`). **Echte KI-Antworten dafür sind noch nicht geprüft** (kein API-Key in der Umgebung) – Bilder von Hand gelesen: alles gut lesbar.
  - Silben: Ein Trennstrich zählt nicht mehr als Wortteil, und ein weit entferntes Wort rutscht nicht mehr auf die vorige Note (94 Zeilen verglichen: 2 geändert, beide in Mater amabilis).
- **Text gleich mitlesen (Build 521, Wunsch Matthias 28.12.2026):** Nach dem Übernehmen eines gelesenen Blatts startet `klTextLesenDialog({noten, sonst})` von selbst, wenn `ntKiOwnKey()` oder ein gültiges, freigeschaltetes Proxy-Token da ist. Nie von selbst anmelden (Google-Fenster nur aus einem Klick).
  Der Key gilt nur über ein Neuladen hinaus, wenn «merken» angehakt ist. «Ohne Text weiter» holt eine laufende Anfrage nicht zurück (kostet sie), ihr Ergebnis wird verworfen (`lauf.stop`). Abschalten: `notatorKlTextGleich` = '0'. Mit nachgebildeter KI geprüft.
- **Angaben, Klammer, Kopfzeile (Build 523, Meldung Matthias 29.12.2026, Mein Jesulein):**
  - `klAngabenPlan`: Die Akkorde bestimmen die Zeile (nur nach Notenhälsen und Bögen), Lautstärke rückt bei Zusammenstoss bis 44 px links vor den Akkord («p C», wie gedruckt), ein Hinweis zur **ersten** Note der Zeile links über den Schlüssel, andere Hinweise über die Akkorde.
  - **Gemeinsamer Schluss:** `e.ga` an der ersten Note, Text in `ly[0]`; gilt bis wieder mehrere Strophen stehen (`klGemEnde`). Im System der Klammer steht er mittig zwischen den Strophenzeilen, danach als eine Zeile. Erkennung (`klGemFinden`): gelesene «}» oder Rest des Abschnitts nur noch in **einer** Zeile, die im System der Klammer
    nicht die oberste ist. Steht der Rest in der obersten Zeile, ist ohne «}» nicht entscheidbar, ob ein Kehrvers gemeint ist – dann keine Klammer. Schon übernommene Stücke werden nicht geändert.
  - **Titel und Namen vom Blatt:** eigener kleiner KI-Aufruf je Stück (`klKopfKi`: Kopf der ersten, Fuss der letzten Seite). Setzt nur leere Felder; der Dateiname als Titel weicht nur, wenn er kein Wort mit dem gedruckten Titel gemeinsam hat. Scheitert er, bleibt der Text trotzdem. **Mit echter KI noch nicht geprüft** (auch «}» nicht).
- **Silben unter Bögen und Handschrift (Build 525, Meldung Matthias 30.12.2026, Mater amabilis):** Die KI hatte richtig gelesen («A- ve, A-ve Ma-ri-a.»); falsch war die Ortung. Ein Bogen durch das «A» macht aus beiden **einen** Fleck, der als zu breit verworfen wird – danach rutschen alle Silben der Zeile. Bei falsch verteilten Silben zuerst im Protokoll
  die gelesene Zeile ansehen, dann die Flecken. Jetzt: `kltOhneBogen` (Bögen, Hälse) und `kltZeilenTrennen` («y» auf dem «d» darunter) ergeben eine **zweite Lesart** `z.frei`; `kltOrten` nimmt die besser passende. Die Zeilensuche bleibt bei den unveränderten Flecken: Bereinigt gesucht, fanden sich auf älteren Blättern falsche Zeilen, und freigelegte Handschrift zog Silben an.
  `kltOrtenAlle`: Bei drei Strophen mit gleicher Silbenzahl ziehen die beiden anderen eine abweichende Silbe leicht an; fehlt genau eine Silbe, wird das passende Wort geteilt. Verglichen an 115 Textzeilen von 14 Seiten: 9 geändert, 6 davon in Mater amabilis; dort alle drei Strophen im Takt mit dem Druck.
- **Lange Rezitationstexte:** Ein Takt breiter als das Blatt wird zwischen Noten geteilt (`klCuts`, Zeile = `[a, b, t0, t1]`); eine Zeile kann also mitten in einem Takt beginnen – Stellen immer über `klLineAt`/`klPosGeo` suchen.
- **Notfall-Sicherung je Tab (Build 512, Auftrag Matthias):** `notatorRecovery_v1:<Tab>` / `notatorKlRecovery_v1:<Tab>`. Ein Tab hält eine Web-Lock-Sperre `notator-tab:<Tab>`; angeboten werden nur Stände ohne Sperre (geschlossen, abgestürzt). Höchstens 12 Stände, 30 Tage. Ist im Tab schon etwas offen, öffnet sich der Stand in einem neuen Tab (`#wieder=`).
  **Schlafende Tabs (Build 515, Meldung Matthias):** Chrome verwirft unbenutzte Tabs («Memory Saver»); sie bleiben in der Leiste sichtbar, verlieren aber die Sperre – ohne `freeze`/`pagehide` (in Chromium mit `chrome.tabs.discard` geprüft; beim Wecken `back_forward`, sessionStorage noch da). «Keine Sperre» heisst also nicht «geschlossen»: Beim echten Schliessen setzt `pagehide` die Marke `zu`.
  `ntRecDiff` vergleicht die Sicherung mit dem Bibliothekseintrag. **Lehre:** Prüfwerte (`base`) überleben ein Update nicht, wenn die neue Fassung Felder ergänzt – vor dem Anpassen vergleichen (`sauber`). Drive-Vergleich bei «ist das wirklich gespeichert?»: Änderungszeit der `.notator`-Datei ansehen.
- **Falsche Markierung nach Custos/Schlüsselwechsel (Build 491, Meldung Matthias):** exsurge zeichnet je Zeile einen wiederholten Schlüssel und einen automatischen Custos, die nicht in `score.notations` stehen. Früher wurden alle Schlüssel und
  Custodes weggefiltert – auch gesetzte («In splendóribus.(f+)»), ab dort war alles um eins verschoben. Zuordnung Notation → SVG-Element nur noch über `gregNotationSvgEls` (je Zeile über `notationsStartIndex`).

- **Akkorde auf andere Strophen übertragen (Build 524, 30.12.2026, Auftrag Matthias):** `245-aenderungen-auf-strophen.js`. Vorgaben hängen an Silbenankern, also
  Zuordnung über die Melodie: Blöcke zwischen Doppelstrichen (oder ab Strophennummer), Abgleich der Choral-Tonhöhen, ab 75 % gleich = Strophe. Überzählige
  Tonwiederholungen (längere Rezitation, Zusatzsilbe) zählen nicht als Abweichung und werden fest zugeordnet: erster Ton ↔ erster, Rest vom Ende her – sonst
  hing das Ergebnis davon ab, aus welcher Strophe man überträgt. Übertragen werden Beginn **und** Dauer des Akkords (feste Akkordwechsel) und auch die Lage,
  die der Satz in der Vorlage automatisch wählt. Automatische Akkorde der übrigen Stellen bleiben je Strophe eigen (Wortbetonung). Eigene Akkorde der anderen
  Strophen bleiben, wo die Vorlage nichts Eigenes hat. Text untereinander braucht das nicht (ein Notensystem). Nicht bei «Quelltext» von Hand.

- **Speichern ohne Überschreiben (Build 539, 02.01.2027, Gesamtprüfung, Auftrag Matthias):** `233-konflikte.js`. Vor jedem Überschreiben einer Drive-Datei vergleicht `ntVorUpload` die Fassung (`headRevisionId`), bei Abweichung den Inhalt (`driveSig`) – Umbenennen und Einordnen sind keine neue Fassung.
  Grundlage ist das **offene Stück des Tabs** (`ntBasis`), nicht der Bibliothekseintrag: den können andere Tabs oder der Offline-Abgleich unterdessen erneuert haben. Wer ein Stück in den Editor lädt oder einen Eintrag schreibt, muss `ntBasisSetzen` bzw. `lr`/`ntAbgleich` setzen. Nach einem Upload nie den alten Eintrag zurückschreiben (`gregLibNachUpload`).
  `sentSig`: Die Antwort auf einen Upload kann ausbleiben, obwohl Drive gespeichert hat – sonst hielte man die eigene Fassung für fremd. Nur mit nachgebildetem Drive geprüft; ob Drive `headRevisionId` immer liefert, ist nicht belegt (fehlt sie, entscheidet der Inhalt).
- **Service Worker (Build 539):** Bibliotheken und Klänge liegen in `notator-libs-v1`, der Updates übersteht; der App-Cache `notator-vN` wechselt je Build. Bei einem Versionswechsel einer Bibliothek `LIB_URLS` in `sw.js` mit anpassen (`tests/offline-sw.test.js` vergleicht mit dem Programm).

- **jsPDF 4 (Build 540):** kommt von jsDelivr (npm-Fassung), nicht mehr von cdnjs. Unterschied zu 2.5.1 bei Notators Bildern: keine leere Transparenzmaske mehr – in verkleinerter Ansicht minimal andere Kantenglättung, das eingebettete Bild ist bildpunktgleich.
- **GregoBase-Proxy (Build 540):** Der laufende Code liegt nur bei Cloudflare; im Repo steht eine neu geschriebene Ersatzfassung gleicher Schnittstelle (`docs/gregobase-proxy.md`).
- **Testlehre NOH (Build 540):** Die Seite setzt 50 ms nach dem Öffnen den Fokus in ein anderes Feld; ein Test, der sofort tippt, schlägt zufällig fehl. Auf den Fokus warten.

- **Registrierung (Build 542, 02.01.2027, Wunsch Matthias):** `255-registrierung.js`. Felder `reg`/`hint` (je Abschnitt, `clCfg`) und `regAt` (Silbenanker wie `lineBreaks`) fehlen, solange sie leer sind – Vorgabewerte in `clNormalizeState` liessen alle gespeicherten Stücke als geändert erscheinen. Der Block wird nach abcjs gezeichnet:
  Der Kopf rückt nach oben (viewBox wächst), die Noten behalten ihre Koordinaten. Hinweise über der Note sind abcjs-Anmerkungen mit `CL_MARK_REG`; `clPlaceLyricAnnotations` schiebt alle anderen Anmerkungen in die Textzeile.

- **Orgelfassung → «Klassisch» (Build 543, 02.01.2027, Wunsch Matthias):** `092-aus-der-orgelfassung.js`, aus `clBuild().models` (ganze Akkorde `_seg`, nicht die je Zeile geteilten `_low`). Die Stufe `D` der Orgel und `s` in «Klassisch» zählen gleich (c′ = 28). Einmalige Übernahme, keine Verbindung danach. `e.vb` verbindet Balken eines Melismas über die Zählzeit hinweg; nur die Übernahme setzt es.
  `kl.vorschlag` schlägt «… – Orgelsatz» als Namen vor: Unter dem Namen des Chorals bot Speichern sonst an, dessen Datei zu überschreiben.
- **Verworfen (Entscheid Matthias 02.01.2027):** Blättern per Bluetooth-Pedal, Anzeige «Bereit für offline», MIDI-Keyboard – nicht erneut vorschlagen.

- **«Üben» mit Orgel (Build 544, 02.01.2027, Wunsch Matthias):** `278-ueben-mit-orgel.js`. Gemeinsame Zählung von Choral und Orgelsatz ist die Nummer der gedruckten Note (`src`; `els.folge` = Spielfolge). Beim Umschalten zählen die Durchgänge **vom Schluss her**, weil eine ab einer Note gestartete Choral-Wiedergabe vorne gekürzt ist.
  «Orgelfassung vorhanden» = Begleitsatz eingeschaltet: Notator erzeugt ihn für jedes Stück, und der Datei ist nicht sicher anzusehen, ob er durchgesehen ist. Die Orgel spielt in ihrer Oktave, der Choral allein in der nächsten Lage (Build 528) – beim Umschalten kann die Melodie deshalb eine Oktave springen.

## 5. Entscheidungen von Matthias (gelten, bis er sie ändert)

Allgemein
- **Bereich «Klassisch» (Entscheid 24.12.2026):** Name «Klassisch»; Start mit der Testseite (Etappe 0); 1–4 Stimmen auf höchstens zwei Systemen (seit 28.12.2026 erweitert auf vier Systeme und acht Stimmen, Meldung Matthias zu Mater amabilis).
  Orgel oder ein Bass-System wie im Orgel-Reiter allenfalls später.
- **Notator für andere (Entscheid 23.12.2026):** Andere dürfen eigene Stücke erstellen und bestehende bearbeiten, aber keine Stücke von Matthias
  ersetzen: Originale als «Leser» freigeben, fremde Stücke beim Speichern als Kopie anlegen. Kein gemeinsames Bearbeiten derselben Datei.
- **«PDF lesen» in der Testphase (Entscheid 23.12.2026):** für alle Testpersonen kostenlos und einfach; Kostengrenze CHF 20 je Person und Monat, CHF 40 über alle –
  was zuerst erreicht ist.
- **Offene Stücke nie überspielen (Entscheid 26.12.2026, «zwingend»):** Nichts, was von aussen kommt (Notenleser, andere Tabs), ersetzt ein offenes Stück ohne ausdrückliche Wahl in diesem Tab.
- **Haltelinien nach der letzten Silbe (29.12.2026):** nur auf Wunsch (`sc.hl`), Vorgabe aus – das Original hat meist keine.
- **Text vom Blatt (Entscheid 28.12.2026):** wird nach den Noten von selbst gelesen, sobald ein API-Key verfügbar ist.
- **Notenleser (Entscheid 26.12.2026):** alles in einem Tab – Lesen im Fenster innerhalb von Notator, Übernahme in denselben Tab.
- **Atempausen «Klassisch» (Entscheid 26.12.2026):** nach jedem Satzende eine Pause zum Luftholen, bei Kommas eine Atempause in der Wiedergabe; Rezitationstöne dauern nach Silbenzahl und Tempo. Vorgaben (26.12.2026): Atempause und Pause nach jedem Satzzeichen rund zwei Noten, Rezitation 100 %. **Neu (27.12.2026): eine Viertel.**
- **Einfügen (Entscheid 26.11.2026, Build 448):** Neue Elemente kommen an die Einfügemarke («⇤ davor»/«danach ⇥» im Notenfenster) oder an
  die getippte Stelle zwischen zwei Neumen; ohne Marke und rechts der letzten Note wie bisher ans Ende. Eingefügte Noten gelten als
  **neue Einträge** (Silbe aus dem Silbenfeld), wie am Ende hinzugefügte. Töne einer bestehenden Silbe ergänzt man im bestehenden
  Eintrag («Töne per Klick» oder Feld «Töne»).
- Ablage: Google Drive (Liturgie › Notator) ist die Hauptablage, die Browser-Kopie nur Offline-Zwischenspeicher; Anmeldung per Google-OAuth.
- Vorrang: Handy-Tauglichkeit und Teilen mit anderen; Hauptnutzer ist Matthias selbst.
- **Speichern unter** wie in Word/Excel: danach arbeitet man in der neuen Datei, das Original bleibt auf dem letzten
  Speicherstand. Neue Abschnitte ändern nie den Dateinamen.
- Die **Build-Nummer** steht auf allen Geräten sichtbar in der Kopfzeile (Entscheid 29.12.2026).
- Vorgeschlagene Dateinamen (PDF, ABC, MusicXML, Teilen) kommen vom **Namen der Notator-Datei**, nie vom aktiven Abschnitt.
- Gelöschte Drive-Dateien (Papierkorb) erscheinen nicht in der Bibliothek; beim Öffnen Warnung und rote Markierung.
- «Freitext» heisst «Notiz» (standardmässig nicht im PDF).
- API-Key für «PDF lesen» (Wunsch Matthias 24.11.2026, Build 421): im API-Feld per Häkchen «merken» im localStorage
  (`notator-anthropic-api-key`), nicht im Drive und nicht in Notator-Dateien. Gleiches Risiko wie das Google-Token (gemeinsame Origin).

Choral
- ♭ gilt standardmässig bis zur nächsten Divisio (Solesmes-Regel per Schalter).
- Ausgeblendete Abschnitte fehlen in Anzeige, Choral-PDF, Orgelansicht und Orgel-PDF; die Wiedergabe bleibt unverändert.
- PC: Seitenansicht – Blatt in A4-Breite mittig, Breite an den Blatträndern ziehbar, je Stück gespeichert;
  bestehende Stücke behalten ihre Breite. Bildschirm und PDF haben dieselben Zeilenumbrüche. Handy unverändert.
- Handy: frühere 50 % Anzeigegrösse = neue 100 %.
- Strophen: Text untereinander unter derselben Melodie oder eigene Noten je Strophe, umschaltbar.
- Alleluja-Vorlagen (wie Gloria Patri): recherchiert, **zurückgestellt** (GR 1961: rund 300 Allelujas, 170 Melodien,
  51 mehrfach; häufigste Typen Modus II «Dies sanctificatus», VIII «Dominus in Sina», IV «Ascendit Deus»).

Orgel
- **Automatische Septakkorde im Phraseninnern (Entscheid 29.12.2026): versuchsweise aus** (`CL_SEPT_INNEN`, Build 522); Matthias will die Wirkung an künftigen Stücken sehen. Schlussformeln und Handgewähltes unverändert. Messung: `docs/begleitsatz-regelwerk.md`, Abschnitt 15.
- **Begleit-Tradition (Entscheid 23.12.2026):** NOH ist die Hauptreferenz, Solesmes nur für Psalmtöne. Testfälle nur als eigene GABC-Transkriptionen, keine Scans.
- Orgelfassung: Melodie in Achteln, Transposition nach Finalis; **Begleitsatz standardmässig an** (Regelwerk: `docs/begleitsatz-regelwerk.md`).
- Die Orgelfassung hat eigenen Titel/Untertitel, sobald bearbeitet – nie zurück in den Choral synchronisiert.
- Mappe: Choral und Orgel getrennt mit eigenem PDF; Orgel standardmässig **mit Begleitsatz, ohne eigenes Pedalsystem**.
- Google-Anmeldung (04.12.2026, wie Gesangs-App/Band-Trainer; Präzisierung Matthias, Build 461): Die automatische Erneuerung per Klick darf nie ein Google-Fenster öffnen, solange Choral- oder Orgelnoten **angezeigt** werden (Choral «Ansehen», Orgel-Tab) oder die Wiedergabe läuft. Beim **Bearbeiten** ist Laden/Speichern in Ordnung.

## 6. Umfeld

- NOH-Notenbibliothek liegt im selben Repo unter `noh/` (eigener Chat «Digitale Musiknotenbibliothek erstellen»); Notator und NOH verlinken sich.
- Schola-Planer und Gesangs-App laufen auf derselben Origin `krohnoshub.github.io` und teilen das Google-Token (siehe Sicherheit in `CLAUDE.md`).

- Vergleichbare Programme (Recherche 17.08.2026): Gregorio/GregorioTeX (Textcode → PDF via LaTeX), Illuminare Score Editor
  (Web, Textcode mit Vorschau, kein Offline-Modus), Square Note und Chant Tools (Apps fürs Lesen/Abspielen, kein echter Editor).
  Alleinstellung von Notator: Neumen per Klick setzen sowie GregoBase-Anbindung und «PDF lesen» aus gedruckten Büchern;
  die Forschung zur Notenerkennung zielt auf mittelalterliche Handschriften, nicht auf moderne Drucke.

## 7. Veraltet – nicht mehr anwenden

Aus der Zeit vor GitHub Pages stammen: versionierte Dateien `Notator_XXX.html`, die «Test-Bibliothek» mit Archiv-Ordner,
`Notator_starten.bat`/`notator_server.py` (lokaler GregoBase-Proxy), Upload über die GitHub-Weboberfläche und
Syntax-Checks per `new Function`. Heute: `src/` + `build.py`, direkte Pushes nach `main` (siehe `CLAUDE.md`), CSP.
