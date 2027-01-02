# Orgel-Begleitsatz: Ist-Analyse und Regelwerk (Entwurf)

Stand: Build 398, 12.11.2026. Phase 1+2 des Konzepts «Orgel-Begleitsatz & PDF lesen», Teil A.
Entwurf; umgesetzt sind die Abschnitte 9–11 (Builds 401 und 490). Zeilenangaben beziehen sich auf `index.html` Build 398.

Kennzeichnung: **[sicher]** = allgemeines Lehrbuchwissen · **[Vorschlag]** = mein Entwurf, zu entscheiden · **[unsicher]** = an Quelle zu prüfen, bevor es Regel wird.

## 1. Ist-Zustand: was heute gilt

| Bereich | Regel heute | Zeile |
|---|---|---|
| Modus | nur Leitertyp aus letztem Ton + Schlüssel-b (ionisch … lokrisch); kein authentisch/plagal, kein Tenor. Kopffeld `mode:` wird gelesen, aber nicht benutzt | 17008, 17023, 16832 |
| Abschnitte | möglicher Wechsel: Anfang und nach Trennstrichen (Zeilenanfang seit Build 538 nicht mehr), Wort-/Melismenbeginn, lange Note, Sprung ≥ kl. Terz, spätestens nach 4 Achteln, Schlusston; mind. 2 Achtel | 17596–17619 |
| Akkordvorrat | leitereigene Dur-/Molldreiklänge, Grundstellung oder Sextakkord; erster Melodieton muss Akkordton sein | 17171–17190 |
| b/h | lokale Leiter = Vorzeichnung + Alterationen im Abschnitt; andere b/h-Form als Zusatzkandidat (+2.5), wenn die Stufe im Abschnitt fehlt | 17174–17177, 17260–17263, 17282 |
| Lagen | B < T < A < tiefster Melodieton; A–T ≤ Oktave, T–B ≤ Duodezime, S–A ≤ Oktave (nur am 1. Ton); Grundton + Terz Pflicht; Quinte fehlt +0.8, Terzverdopplung +1.5; nur die 24 günstigsten Lagen je Akkord | 17192–17221 |
| Akkordkosten | Nebenton akkordfremd +0.6, langer Ton +6; Anfang nicht Finalis +1; Phrasenschluss nicht Finalis +2.5 (maior/finalis) bzw. +0.6 (minor); Schluss nicht Finalis +20; Sextakkord +1.2, am Phrasenschluss gesperrt | 17279–17293 |
| Übergang | Liegenlassen kostet 0.35–0.5, Quint-/Quartwechsel 0, Terz 0.15, Sekunde 0.45; Wechsel auf Einzelachtel +1.5; Bewegung A/T 0.15, B 0.08 je Halbton; Sprungzuschläge; gleichgerichtete Quint-/Oktavparallele +10 | 17336–17366 |
| nach Atemzeichen / Divisio minor | gleicher Akkord +3 (gleiche Lage) bzw. +1.2 | 17320 |
| Suche | dynamische Programmierung 1. Ordnung über die Abschnitte | 17305–17333 |
| Vorgaben | je Abschnitt Stufe, Lage oder freier Akkord, relativ zur Finalis; `legacyKeys` als Ausweichschlüssel | 17230–17242, 17265–17274 |

## 2. Schwächen (konkret)

1. **Kein Modusbegriff** (17023): Modus I und II, III und IV usw. werden gleich behandelt; Tenor und modustypische Kadenzstufen fehlen. Die einzige «Kadenzregel» ist «Finalis-Akkord bevorzugt» (17286).
2. **Finalis = letzter Ton** (17008): falsch bei Stücken, die nicht auf der Finalis enden (Psalmton mit Differenz, Antiphon + Psalmvers, mehrteilige Abschnitte).
3. **Unruhe bei Rezitation**: Wechsel kostet nichts, Liegenlassen kostet (17347); spätestens alle 4 Achtel entsteht ein Abschnitt (17611); nach Atemzeichen wird ein Wechsel erzwungen (17320). Das widerspricht der Konzept-Regel «Rezitation mit liegendem Akkord». Im Test `rezitation8` wechselt der Satz mitten in der Rezitation nach e-Moll und zurück.
4. **Kadenz ohne Vorbereitung**: nur der Schlussakkord ist geregelt, nicht die Wendung davor (Penultima). In Modus III/IV ist immer e-Moll in Grundstellung erzwungen; F-Dur → e-Moll ist nur durch die Parallelenstrafe gebremst.
5. **Parallelen sind nur teuer, nicht verboten** (17363: +10), und nur zwischen letztem Melodieton des alten und erstem des neuen Abschnitts geprüft. Antiparallelen, Stimmüberschneidung und **Querstand** (b gegen h in verschiedenen Stimmen) werden nicht geprüft. Test `bh1`: B-Dur → e-Moll mit Querstand B/H und Tritonus im Bass.
6. **Spielbarkeit ohne Pedal**: T–B bis 19 Halbtöne erlaubt (17203), auch wenn kein Pedal gewählt ist – 15 von 25 Befunden im Testlauf sind linke-Hand-Griffe von 15–16 Halbtönen. Rechte Hand: nur der erste Melodieton wird gegen den Alt geprüft (17206), nicht die Spitze des Melismas.
7. **Vorauswahl der 24 Lagen** nach statischen Kosten (17218–17220) kann die stimmführungsmässig beste Lage abschneiden, bevor die Übergänge sie bewerten.
8. **Suche 1. Ordnung**: Pendeln (I–IV–I–IV) und harmonischer Rhythmus über mehr als zwei Abschnitte sind nicht bewertbar.
9. **Anfangsakkord** nur mit +1 an die Finalis gebunden (17284); Test `modus8` beginnt in C-Dur.
10. **Gewichte ohne Namen und Begründung**: rund 30 Zahlen im Code; keine Erklärung je Akkordwahl möglich.
11. **Notlösung Pausen** (17301), wenn keine Lage passt (Alt muss unter dem tiefsten Melodieton liegen, 17206) – bei tiefen Melodien mit grossem Ambitus möglich; bisher ohne Test mit echtem Material.

## 3. Regelwerk (Entwurf)

### 3.1 Modusprofile

Finalis, Tenor, Ambitus: **[sicher]**. Kadenzstufen: **[unsicher]** – übliche Angaben der Moduslehre, im Choral nicht durchgehend gültig; am Korpus zu prüfen. Akkorde: **[Vorschlag]**, in untransponierter Lage notiert.

| Modus | Finalis | Tenor | Ambitus | Kadenzstufen (Töne) | Hauptakkorde | Schlussakkord | Meiden / Vorsicht |
|---|---|---|---|---|---|---|---|
| I | D | A | D–d (C) | D, A, F | d, a, F, C, (g mit b) | d | h-vermindert; B-Dur nur mit b in der Melodie oder in deren Nähe |
| II | D | F | A–a | D, F, (C) | d, F, C, a | d | wie I; tiefe Lage → Alt-Spielraum eng |
| III | E | C (alt: H) | E–e | E, C, G, (A) | e, C, G, a | e (siehe 3.2) | F-Dur → e-Moll (Parallelen); h-vermindert |
| IV | E | A | H–h (C–c) | E, A, G, (D) | e, a, G, d, C | e (siehe 3.2) | wie III |
| V | F | C | F–f | F, C, A | F, C, a, d, (B mit b) | F | h-vermindert; Tritonus F–H im Bass |
| VI | F | A | C–c | F, A, (C, D) | F, d, a, C, (B) | F | wie V |
| VII | G | D | G–g | G, D, C | G, d, C, a, e | G | D-Dur (fis leiterfremd) |
| VIII | G | C | D–d | G, C, (D, F) | G, C, a, F, d | G | wie VII |

- Modusbestimmung **[Vorschlag]**: 1. Kopffeld `mode:` (wird bereits gelesen), 2. sonst Finalis + Ambitus (liegt die Melodie mehrheitlich über der Finalis und erreicht die Oktave → authentisch; reicht sie eine Quarte darunter → plagal), 3. im Menü überschreibbar. Transponierte Finales (A, H, C als Affinales) über die Intervallstruktur zuordnen.
- Der Tenor-Akkord ist der Akkord, der den Tenor als Grundton oder Quinte enthält (z. B. Modus VIII: C-Dur, Modus I: a-Moll oder d-Moll) – welcher bevorzugt wird, ist Traditionsfrage **[unsicher]**.

### 3.2 Kadenzen

**[Vorschlag]**, abhängig vom Entscheid «Begleittradition»:

| Stelle | Regel |
|---|---|
| Divisio finalis / Schluss | Finalis-Akkord in Grundstellung, Finalis im Bass (wie heute). Penultima bevorzugt: Stufe eine Quarte/Quinte entfernt (plagal: IV → I; modal: VII → I, z. B. C → d, F → G) |
| Divisio maior | Schluss der Melodie auf Finalis → wie Schluss. Schluss auf Tenor oder anderer Kadenzstufe → Akkord mit diesem Ton als Grundton oder Quinte (Halbschluss), nicht in die Finalis zwingen |
| Divisio minor | kein Kadenzzwang; Grundstellung bevorzugt, Akkord darf über die Divisio liegen bleiben |
| Divisio minima / Atemzeichen | Akkord bleibt liegen (heute: Wechsel erzwungen, Zeile 17320 – Nutzervorgabe vom Oktober, **bitte bestätigen oder ändern**) |
| Modus III/IV, Schluss | Varianten: (a) e-Moll, Penultima a-Moll oder d-Moll in Gegenbewegung; (b) leere Quinte E–H; (c) E-Dur (leiterfremdes Gis, tonal gefärbt). Heute immer (a). **Entscheid nötig**; welche Variante in Solesmes-Sätzen bzw. NOH überwiegt, ist **[unsicher]** und am Material zu zählen |

### 3.3 Psalmtöne und Rezitation

- Erkennung **[Vorschlag]**: ≥ 4 Silben in Folge auf demselben Ton = Rezitation; oder Stück stammt aus dem Psalmton-Assistenten (Kennzeichen im Kopf).
- Rezitation: ein Akkord liegt, keine Zwangsabschnitte alle 4 Achtel, kein Wechsel nach Atemzeichen.
- Wechsel nur an Initium (→ Tenor-Akkord), Flexa, Mediatio (Akzentsilbe), Terminatio (Akzentsilbe, Schlusston).
- Schlussakkord bei Differenzen, die nicht auf der Finalis enden **[unsicher]**: Akkord der Differenz oder Finalis-Akkord der Antiphon – Praxis je nach Begleitbuch verschieden; **Entscheid nötig**.

### 3.4 b/h-Regel

- Geltung des ♭ in der Melodie bleibt wie heute (bis Divisio, Schalter «Solesmes: bis Wortende») **[bestehender Nutzerentscheid]**.
- Neu **[Vorschlag]**: Der Satz verwendet in einem Abschnitt und im Abschnitt davor/danach nie die andere Form derselben Stufe in einer anderen Stimme (Querstand-Verbot, harte Regel).
- Akkorde mit b (B-Dur, g-Moll) ohne b in der Melodie: nur in Modus I/II/V/VI und nur, wenn bis zur nächsten Divisio kein h in der Melodie steht **[Vorschlag]**; heute pauschal +2.5.
- Tritonus-Schritt im Bass (F–H, B–E) meiden.

### 3.5 Stimmführung

| Regel | heute | Entwurf |
|---|---|---|
| Quint-/Oktavparallelen (gleichgerichtet) | +10 | hart verboten innerhalb einer Phrase; über Divisio maior/finalis erlaubt |
| Antiparallelen | – | Aussenstimmen: meiden (Kosten) |
| Stimmkreuzung | hart | hart (bleibt) |
| Stimmüberschneidung | – | Kosten |
| Querstand | – | hart (siehe 3.4) |
| Terzverdopplung | +1.5 | bleibt; im Sextakkord milder **[unsicher]** |
| Vorhalte, Durchgänge in Mittelstimmen, Septakkorde | nicht möglich | **offener Entscheid** – erst nach Antwort entwerfen |

### 3.6 Spielbarkeit

**[Vorschlag]**; Grenzwerte bitte an der eigenen Hand bestätigen.

- Ohne Pedal: linke Hand T–B ≤ Oktave (12), ausnahmsweise None/Dezime (≤ 16) mit Kosten. Mit Pedal: T frei bis Duodezime über dem Bass (wie heute).
- Rechte Hand: höchster Melodieton des Abschnitts minus Alt ≤ Oktave; sonst Alt in die linke Hand (dann gilt links A–B ≤ Oktave) – braucht dreistimmige Lagen als Alternative.
- Pedal: Grundtöne bevorzugt, Sextakkord nur stufenweise erreicht und verlassen, Sprünge ≤ Quinte bevorzugt, keine Wechsel auf Einzelachteln.
- Ambitus Orgel: Bass nicht unter C (heute C2 = Grenze, gut).

## 4. Architektur (Skizze, nicht umgesetzt)

- `CL_MODES` als Datentabelle (3.1), `CL_W` als benannte Gewichte mit Kommentar; harte Regeln als Filter, weiche als Kosten.
- Kosten liefern Teilbeträge mit Etikett → Begründung im Akkordmenü («Halbschluss auf Tenor, Modus VIII»).
- Vorgabenformat und `legacyKeys` unverändert; durch Tests abgesichert.

## 5. Quellen, die für die [unsicher]-Punkte nötig sind

Aus dem Gedächtnis genannt, **nicht nachgeschlagen**; Verfügbarkeit und Rechtslage (gemeinfrei?) sind vor Gebrauch zu prüfen.

- Nova Organi Harmonia (Lemmens-Institut Mecheln) – liegt als NOH-Bibliothek bereits vor; Referenzsätze und Zählung der Kadenzformen je Modus.
- Solesmes-Richtung: Henri Potiron, Traité/Leçons d'accompagnement du chant grégorien; Giulio Bas, Méthode d'accompagnement du chant grégorien.
- Deutschsprachig: Max Springer, Die Kunst der Choralbegleitung; Dominicus Johner, Neue Schule des gregorianischen Choralgesangs (Moduslehre).
- Flor Peeters, Méthode pratique pour l'accompagnement du chant grégorien.
- Psalmtöne: Liber Usualis / Antiphonale Monasticum (Tondaten im Code bereits aus jgabc).

## 6. Offene Entscheide (vor jeder Änderung am Harmonisierer)

1. Massgebende Begleittradition (Solesmes-Stil, NOH, eigene Praxis).
2. Nur Dreiklänge, oder Vorhalte, oder auch Septakkorde.
3. Quelle der Referenzsätze (gemeinfreie Begleitbücher, eigene Sätze, beides).
4. Akkordwechsel nach Atemzeichen: beibehalten (Vorgabe Oktober) oder liegen lassen.
5. Schluss in Modus III/IV: e-Moll, leere Quinte oder E-Dur.
6. Schlussakkord bei Psalmton-Differenzen.
7. Griffweite ohne Pedal: Oktave oder Dezime.

### Entscheide vom 12.11.2026 (Matthias)

- Zu 2: Septakkorde (und damit auch Vorhalte) sind erlaubt.
- Zu 4: Nach Atemzeichen/Divisio grundsätzlich immer ein Akkordwechsel (Klarheit für die Sänger, wann es weitergeht). Gilt auch bei Rezitation; 3.2/3.3 sind entsprechend anzupassen.
- Zu 5 und 6: «was gebräuchlich ist» – noch nicht belegt; am Referenzmaterial auszuzählen.
- Zu 7: ohne Pedal Oktave als Regel, Dezime in Ausnahmefällen (mit Kosten).
- Offen: 1 (Tradition) und 3 (Referenzsätze).

### Entscheide vom 23.12.2026 (Matthias)

- Zu 1: **Nova Organi Harmonia ist die Hauptreferenz; Solesmes (Potiron, Desrocquettes) nur für Psalmtöne.**
- Zu 3: Regeln aus NOH und gemeinfreien Quellen ableiten; Testfälle nur als **eigene GABC-Transkriptionen**. Keine Scans oder abgeschriebenen Begleitsätze ins (öffentliche) Repo.
- Zu 4: unverändert – nach Strichen und Atemzeichen wechselt der Akkord, obwohl er in der NOH dort meist liegen bleibt (Abschnitte 7 und 10).

## 7. Pilot NOH: «Tu es Petrus» (Communio VI, NOH 1163)

Aus dem Scan gelesen (14.11.2026), **Aussenstimmen und Kadenzen sicher, Mittelstimmen stellenweise unsicher; von Matthias gegenzuprüfen**. Vorzeichnung 1 ♯, Finalis G (Modus VI einen Ton höher).

| Stelle | Akkord (Bass) | Beobachtung |
|---|---|---|
| ædi-**fi**- | D-Dur | |
| -**cá-bo** | e-Moll | Tenor und Bass im Einklang; Alt liegt |
| Viertelstrich vor «Ecclésiam» | e-Moll bleibt, Bass übergebunden | **kein Wechsel am Strich**, Wechsel erst auf «-clé-» |
| Ec-**clé**- | G-Dur als Sextakkord (H im Bass) | |
| -si-**am** | C-Dur | |
| **me**- | G-Dur Sextakkord → Grundstellung | Finalis im Tenor liegt die ganze Schlussphrase |
| -**am.** | G-Dur, Quartvorhalt c → h im Alt, ohne Quinte | Schluss: I⁶ – IV – I⁶ – I mit Vorhalt 4–3 |

Erste Zeile (unsicherer gelesen): Beginn mit Sextakkord, «Petrus» schliesst auf D-Dur (Halbschluss), danach lange e-Moll-Fläche; Septakkorde (a-Moll mit G) kommen vor.

Folgerungen (ein Stück, **keine Statistik**):
- Akkorde wechseln langsam (meist Halbe), Mittelstimmen gehen stufenweise, viele Überbindungen.
- Sextakkorde, Septakkorde und Vorhalte sind normal – deckt sich mit Entscheid 2.
- Am Viertelstrich bleibt der Akkord hier liegen – **widerspricht Entscheid 4** (immer Wechsel). Der Entscheid geht vor; beim Vergleich mit NOH sind solche Stellen auszunehmen.
- Schlussakkord ohne Quinte, Terz im Alt; die plagale Wendung IV – I ist hier die Kadenz.

## 8. Auswertung NOH: 23 Schlusskadenzen (14.11.2026)

Quelle: die 19 hochgeladenen PDFs (`tests/korpus/noh/`), Daten in `tests/korpus/noh-kadenzen.json`.
Gelesen sind nur **Schlüsse** (Stück-, Vers- und Amen-Schlüsse), keine Binnenkadenzen. Schlussakkord und Bass sind gut lesbar; der vorletzte Klang und die Mittelstimmen sind weniger sicher. 21 von 23 gelten als sicher, 2 sind ausgenommen (siehe unten). Stichprobe klein und ungleich verteilt (Modus VIII: 6, I: 5, IV: 3, VII: 2, II/V/VI: je 1–2, III: 0) – **Tendenz, kein Beweis**.

### Befunde

| Merkmal | Anzahl (von 21) |
|---|---|
| Schlussakkord in Grundstellung | 21 |
| Schlussakkord vollständig (mit Quinte) | 16; ohne Quinte 2; Finalis als Quinte 3 |
| **Quartvorhalt 4–3** vor dem Schlussakkord (meist im Tenor) | 15 |
| Vorletzter Klang: **Moll-Septakkord auf der 5. Stufe** (z. B. c-Moll⁷ → F-Dur, a-Moll⁷ → d-Moll); seine Septime wird zum Vorhalt | 8–9 |
| Vorletzter Klang: Dur-Akkord einen Ganzton unter der Finalis (F → G, C → D), oft als Sextakkord | 2 |
| Vorletzter Klang: 4. Stufe (plagal) | 3 |
| Vorletzter Klang: 6. Stufe (B → d, Es → g) | 2 |
| Leittonalteration (Dur-Dominante) | 0 |

### Antworten auf die offenen Entscheide

- **Entscheid 5 (Schluss Modus III/IV):** In allen drei Sätzen im Modus IV (Gloria, Sanctus, Agnus der Messe I) steht am Schluss **weder e-Moll noch E-Dur, sondern der Moll-Akkord eine Quarte über der Finalis** – die Finalis ist Quinte des Schlussakkords (untransponiert: Melodie endet auf E, Akkord a-Moll). Ein weiterer Satz mit phrygischem Schluss (Introitus S. 324, Modus nicht bezeichnet) macht es gleich. Für **Modus III fehlt ein Beleg**: der einzige Kandidat (Communio «Dico autem vobis», Überschrift «III») endet in meiner Lesung melodisch auf G mit G-Dur, was nicht zu Modus III passt – ungeklärt, bitte am Original prüfen.
- **Entscheid 6 (Psalmton-Schlüsse):** Vier Gloria-Patri-Schlüsse gelesen. Drei enden auf der Finalis → Finalis-Akkord. Einer (Gaudeamus, Modus I) endet melodisch auf F → trotzdem d-Moll, F ist Terz. Regel-Vorschlag: Schlusston der Differenz als Akkordton des Finalis-Akkords nehmen, wenn er dazu passt. Für Differenzen, deren Schlusston **nicht** in den Finalis-Akkord passt (z. B. Ton I auf G oder A), gibt es **keinen Beleg**.
- **Entscheid 2 (Septakkorde/Vorhalte):** durch das Material klar gestützt.

### Vorschlag für die Schlussformel (ersetzt 3.2, Zeile «Divisio finalis»)

1. Schlussakkord: Finalis im Bass, Grundstellung, vollständig. Modus IV (und vorläufig III): Moll-Akkord eine Quarte über der Finalis, Finalis als Quinte.
2. Davor Quartvorhalt 4–3 in einer Mittelstimme, wenn die Melodie am Schluss mindestens zwei Pulse auf der Finalis oder einem Akkordton liegt; sonst ohne Vorhalt.
3. Vorletzter Klang nach Priorität: Moll-Septakkord auf der 5. Stufe (Septime wird liegend zum Vorhalt) → Dur-Akkord unter der Finalis → 4. Stufe. Massgebend ist, welcher zu den Melodietönen passt.
4. Nie Leittonalteration.

### Ausgenommen / offen

- `0912` Dico autem vobis: Modusangabe und gelesener Schluss widersprechen sich.
- `1171a` Agnus Dei I: Bass (d-Moll) sicher, Oberstimme unscharf.
- Nicht gelesen: Versschlüsse in 0728 und 1112, 1145 (Gaudens gaudebo) ganz, alle Binnenkadenzen (Divisio maior/minor). Die Binnenkadenzen wären der nächste Schritt für Entscheid 4 und die Halbschluss-Regel.

## 9. Umsetzung Build 401 (14.11.2026)

Von Matthias bestätigt: Schlussformel aus Abschnitt 8 (auch der Quart-Akkord in Modus III/IV); «Dico autem vobis» ist Modus III und endet auf G mit G-Dur (Lesung korrekt).

Umgesetzt in `src/js/3-orgel-und-mehr/030-begleitsatz-…js`:

- Schlussakkord: Finalis-Akkord; phrygisch (Halbton über der Finalis) Moll-Akkord eine Quarte höher.
- Quartvorhalt (Grundton–Quarte–Quinte) im Abschnitt direkt vor dem Schluss, Moll-Septakkord der 5. Stufe in den zwei Abschnitten davor – jeweils nur, wenn der tragende Melodieton passt, keine Vorgabe gesetzt ist und kein Trennstrich dazwischen liegt. Die Dissonanz liegt nie in der Melodie, wird nicht verdoppelt und löst sich liegend oder stufenweise abwärts auf.
- Schlussabschnitt wird vom **letzten** Ton getragen (Schluss «a g» = Vorhalt über dem Schlussakkord statt Akkord auf a).
- Ohne Pedal: linke Hand höchstens Dezime, über Oktave mit Kosten; rechte Hand über Oktave mit Kosten. Mit Pedal wie bisher.
- Querstand (b gegen h in verschiedenen Stimmen) kostet 4.
- Vorgaben: unverändert. Eine Stufen-Vorgabe wählt weiterhin den reinen Dreiklang – so lässt sich ein Vorhalt/Septakkord auch abwählen.

Noch offen für «die ganze Begleitung» (Reihenfolge = Vorschlag):

1. Binnenkadenzen (Divisio maior/minor) nach NOH – Auswertung siehe Abschnitt 10, sobald gelesen.
2. Modus V/VI ohne b in der Melodie: Harmonie mit b bevorzugen (NOH notiert «Tu es Petrus» mit C-Dur, der Harmonisierer wählt sonst die lydische Leiter mit A-Dur).
3. Septakkorde und Vorhalte auch im Phrasen-Innern, Durchgänge in Mittelstimmen.
4. Rezitation/Psalmtöne (liegender Akkord), Modusprofile mit Tenor, Anfangsakkord.
5. Referenzvergleich: ganze NOH-Sätze als Testfälle (braucht die Melodien als GABC).

## 10. Binnenkadenzen NOH (Stichprobe) und zweiter Schritt in Build 401 (15.11.2026)

Gelesen: 9 Binnenschlüsse (Gloria I: 4, Ave Maria: 3, Ecce virgo: 1, Dico autem vobis: 1). **Nur qualitativ**: in dieser Auflösung sind Bass und Oberstimme lesbar, die Mittelstimmen oft nicht eindeutig; eine Zählung wie bei den Schlüssen ist damit nicht belastbar.

Beobachtet:
- Vor Atemzeichen und Viertelstrich bleibt der Akkord meist liegen (Bögen über den Strich). Widerspricht Entscheid 4 – **der Entscheid (immer Wechsel) geht vor**.
- Auch an Binnenkadenzen stehen Vorhalte und Durchgangsnoten in den Mittelstimmen (z. B. Ave Maria, «tecum:»).
- Im Gloria (Modus IV) schliessen Binnenphrasen auf der Finalis mit demselben Akkord wie der Schluss (Finalis als Quinte).
- «Tu es Petrus» (Modus VI) wird mit b harmonisiert (4. Stufe als Dur-Akkord).

Umgesetzt (zweiter Commit in Build 401):
- Quartvorhalt auch vor dem Schlussakkord einer Binnenphrase (Divisio maior/finalis); er muss sich in den Dreiklang über demselben Grundton auflösen.
- Moll-Septakkorde im Phrasen-Innern möglich (kleine Zusatzkosten, also nur wo die Stimmführung davon profitiert).
- Modus V/VI: Akkorde mit b bevorzugt, Akkorde mit h zurückgestellt, solange der Abschnitt kein h in der Melodie hat.

Nicht umgesetzt, weiterhin offen: Rezitation/Psalmtöne, Modusprofile mit Tenor (authentisch/plagal), Durchgänge in Mittelstimmen, Anfangsakkord, Vergleich ganzer NOH-Sätze (braucht die Melodien als GABC und besser lesbare Scans oder Matthias' Gegenprüfung).

## 11. Rezitation und Psalmtöne (Build 490, 23.12.2026)

Quelle: Henri Potiron, *Treatise on the Accompaniment of Gregorian Chant* (engl. 1933), Teil III, Kap. IV, § 3 «Psalmody», S. 146–153, gelesen über die
Texterkennung des Scans bei Corpus Christi Watershed (nicht am Druckbild geprüft). Die Setzweise bei daktylischem und spondeischem Schluss bestätigt
Dom Gregory Murray, der sie bei Desrocquettes und Potiron kritisiert (er würde den Akkord immer auf den Akzent setzen).

| Regel | Quelle | Umsetzung |
|---|---|---|
| Auf dem Rezitationston liegt der Akkord; Wechsel dort nur sehr zurückhaltend | S. 149 f. | ab 5 gleichen Einzeltönen in Folge kein automatischer Wechsel, auch über den Zeilenumbruch |
| Mediatio/Terminatio: zwei bis drei Akkorde | S. 147–149 | Wechsel vor dem Schluss, an Neumen und auf dem langen Schlusston |
| Daktylus (Dó-mi-nus): Akkord auf dem letzten Akzent; Spondeus (tu-ó-rum): eine Silbe davor | S. 147 f. | `clMarkRecitation`; Akzent aus dem Text, sonst vorletzte Silbe |
| Flexa durch eine Bewegung der Harmonie markieren | S. 150 | deckt sich mit Entscheid 4 |
| 7. Ton: G-Dur statt d-Moll auf dem Rezitationston | S. 149 | Kosten 3 auf d-Moll, als Liegeakkord (ab 5 Achteln) 9 |
| 1. Ton: a-Moll passt nicht zum Rezitationston | S. 150 | ebenso auf a-Moll |
| 3./8. Ton: F-Dur, 2. Ton: B-Dur nur als Durchgang | S. 150 | Kosten 2 bzw. 6 |

**Schlussakkord bei Differenzen (Entscheid 6):** Dazu sagt Potiron nichts. Es gilt der eine NOH-Beleg aus Abschnitt 8 (Gaudeamus, Schluss auf F → d-Moll):
Liegt der Schlusston im Finalis-Akkord des Modus, steht dieser (1 f → d-Moll, 5 a → F-Dur, 7 b → G-Dur). Sonst wie bisher ein Akkord auf dem Schlusston
(1 g → G-Dur, 8 c → C-Dur) – **weiterhin ohne Beleg**.

**Geltung:** Die Regeln je Ton gelten nur, wenn der Modus angegeben ist (`mode:` oder Annotation; der Psalmton-Assistent setzt ihn) und mindestens zwei Phrasen
auf dem Rezitationston dieses Modus rezitieren. Das Liegenlassen gilt für jede Rezitation. Eigene Akkordvorgaben bleiben gültig; Stücke mit sehr alten
Vorgaben (laufende Nummer, vor Build 299) behalten die alte Einteilung.

**Weiterhin offen:** Modusprofile ausserhalb der Psalmtöne, Durchgänge in Mittelstimmen, Anfangsakkord (NOH-Stichprobe zu klein), Vergleich ganzer Sätze mit
eigenen Transkriptionen. **Klanglich nicht geprüft – bitte an der Orgel anhören.**

## 12. Halbschluss im Modus V/VI (Build 500, 26.12.2026)

Anlass: Matthias, Gloria VIII (nach D): fast alle Teilabschnitte endeten auf D-Dur, auch wenn die Melodie auf A schliesst. Frage, ob A-Dur mit Neubeginn auf D-Dur sachlich richtig wäre.

**Auszählung NOH 1197** (Gloria VIII, Flor Peeters, in D mit 2♯; aus dem Scan gelesen, Aussenstimmen gut lesbar):

| Schlusston der Melodie | Akkord | Anzahl |
|---|---|---|
| A (5. Ton über der Finalis = Tenor) | A-Dur (6× Grundstellung, davon 5× mit Vorhalt 4–3; 3× Sextakkord) | 9 |
| | fis-Moll | 9 |
| | D-Dur | **0** |
| D (Finalis) | D-Dur | alle |

- Schliesst die Melodie auf der Finalis, ist der Akkord des 5. Tons nicht möglich (D gehört nicht zu A-Dur) – dort bleibt der Finalis-Akkord.
- Der Neubeginn steht in der NOH etwa zur Hälfte auf D-Dur, sonst oft auf A-Dur als Sextakkord. Matthias wünscht D-Dur; das gilt, wo der erste Melodieton passt.
- Keine Leittonalteration: Cis ist in dieser Lage leitereigen (untransponiert: C-Dur mit E).

**Umsetzung** (`CL_HALB`): Akkord des Schlusstons ohne Zusatzkosten, Moll-Akkord der 3. Stufe +1.5, andere +4; Neubeginn danach ohne Finalis-Akkord +2. Gilt an allen Strichen und Atemzeichen, nicht für den Stückschluss, nicht für Psalmtöne und nicht
gegen eigene Akkordvorgaben. Im Gloria VIII enden damit alle 18 Teilabschnitte auf A mit A-Dur, 15 davon gehen mit D-Dur weiter.

**Geltung:** Finalis F und kein anderer Modus angegeben (`clIsF56`) – ein Ausschnitt im 1. Ton, der auf F endet, ist ausgenommen.

**Offen:** andere Modi (erst auszählen); Vorhalt 4–3 im Halbschluss; fis-Moll als Abwechslung bei vielen gleichen Schlüssen hintereinander.

## 13. Akkordart von Hand (Build 502, 26.12.2026)

Anlass: Matthias, Sanctus VIII: C⁷ auf dem 5. Ton, Auflösung nach F-Dur vor dem Atemzeichen. Nur auf Wunsch über das Akkordmenü («Art»), nie automatisch.

| Art (`x.k`) | Töne | Verhalten |
|---|---|---|
| `7` | Grundton, Terz, kleine Septime (Quinte entbehrlich) | Septime schrittweise abwärts; Auflösung eine Quarte höher bevorzugt (+3 sonst); Dur-Terz bleibt oder geht einen Halbton aufwärts (+1 sonst) |
| `sus` | Grundton, Quarte, Quinte | Auflösung in den Dreiklang auf demselben Grundton |
| `org` | Grundton, Quinte, Septime, im Bass die Quarte (= Grundton des Folgeakkords) | wie `7`, nur für Dur; der Bass bleibt liegen |

Beleg für `org`: NOH, Sanctus VIII (Flor Peeters): Bass F und Alt C liegen, Tenor B → A, keine Terz E. Der reine Dominantseptakkord mit Terz ist in der NOH an dieser Stelle **nicht** belegt – er klingt dur-moll-tonal, ist aber möglich.
**Klanglich nicht geprüft.**

## 14. Vorzeichnung und Teilschlüsse im Modus IV (Build 514, 26.12.2026)

Anlass: Matthias, Credo I (E → Fis): «Leitmelodie korrekt, Akkorde klingen holprig; eigentlich 2♯ statt 1♯?»

**Vorzeichnung:** Die Melodie enthält 16-mal b und nie h; die Regel aus Build 484 (Credo III) machte daraus 1♭. Über der Finalis E ergibt das eine verminderte Quinte («lokrisch», kein Kirchenton). Jetzt gilt bei Finalis E nur der Schlüssel. Beleg: NOH 1235
(Credo I, gleiche Lage, Finalis Fis) hat 2♯ und einzelne Auflösungszeichen. **Nicht einheitlich:** NOH Credo II (gleicher Modus, anderer Bearbeiter) hat nur 1♯.

**Auszählung NOH 1235, Teilschlüsse** (aus dem Scan gelesen; in Fis, in Klammern untransponiert):

| Schlusston der Melodie | Akkord | Anzahl |
|---|---|---|
| A [G] | D-Dur [C-Dur], davon rund 7 als Sextakkord | 16 |
| | a-Moll [g-Moll], nur in oder direkt nach Phrasen mit b | 9 |
| | fis-Moll, A-Dur [e-Moll, G-Dur] | **0** |
| H [A] | h-Moll [a-Moll] | 8 |
| | G-Dur [F-Dur] | 3–4 |
| Fis [E] | h-Moll [a-Moll] / D-Dur [C-Dur] | 4 / 3 |
| E [D] | e-Moll [d-Moll] | 3 |

Gegenprobe Credo II (rund zwei Drittel gelesen): gleiches Bild; Schlüsse auf G [F] mit G-Dur oder e-Moll – dafür gibt es keine Regel, dort entscheidet weiter die Automatik.

**Umsetzung** (`CL_PHRYG`): Zusatzkosten je Schlusston und Akkord, an allen Strichen und Atemzeichen. Nicht für den Stückschluss, nicht für Psalmtöne, nicht gegen eigene Akkordvorgaben. In Phrasen mit b kostet ein Akkord mit h zusätzlich 3.
Credo I und II: alle Teilschlüsse auf A, H, Fis und E liegen jetzt im Muster der Tabelle.

**Geltung:** nur mit angegebenem Modus 4 und Finalis E. Modus III ist nicht ausgezählt und unverändert (ausser der Vorzeichnung).

**Offen:** a-Moll [g-Moll] nach b wählt die Automatik im Credo I nie (die NOH in 9 von 25 Fällen) – im Akkordmenü möglich; Sextakkorde an Teilschlüssen. **Klanglich nicht geprüft.**

## 15. Prüfung «unerwartete Akkorde» (27.12.2026; Septakkorde innen seit Build 522 aus)

Anlass: Matthias, «besser, aber trotzdem oft noch unerwartete Akkorde». Grundlage: 28 seiner Stücke, davon 9 mit von Hand gewählten Akkorden (71 Stellen).

**Was er ändert** (fünf stark bearbeitete Stücke): automatische Septakkorde zu 56 % (10 von 18), Dreiklänge zu 16 % (25 von 159), Dreiklänge mit h ohne h in der Melodie zu 24 % (10 von 41). Einen Septakkord hat er selbst nie gewählt.

| Variante | geänderte Akkorde | seine Korrekturen getroffen (von 71) | von ihm Belassenes geändert (von 171) |
|---|---|---|---|
| heute | – | 12 | 6 |
| Septakkorde nur noch in Schlussformeln | 12.5 % | **18** | 10 |
| Septakkorde innen nur, wenn die Septime liegen bleibt | 5.5 % | 14 | 10 |
| Modus I/II: h-Akkorde nur bei h in der Phrase | 4.3–4.8 % | 16–17 | 53–58 |
| gleicher Grundton hintereinander teurer | 19–29 % | 14–18 | 39–62 |

Septakkorde im Phraseninnern weglassen: 138 → 7 Septakkorde; Schrittweite in Alt und Tenor 1.92 → 2.02 Halbtöne je Wechsel, Bass 2.87 → 2.77 – kaum Einbusse. Die beiden anderen Richtungen ändern vor allem Akkorde, die er stehen liess: verworfen.
**Grenzen:** wenige Stücke; «belassen» heisst nicht sicher «gefällt»; nicht angehört. NOH: Septakkorde an Schlüssen sind belegt, im Phraseninnern nicht ausgezählt.

**Umgesetzt (Build 522, 29.12.2026, Entscheid Matthias, versuchsweise):** `CL_SEPT_INNEN = false`. Vorher/nachher an 28 seiner Stücke: 396 von 3008 Akkorden anders (13 %), Septakkorde 176 → 11 (Schlussformeln); alle 71 Handvorgaben unverändert.
Es ändern sich auch Nachbarakkorde, weil die Optimierung über das ganze Stück läuft. Prüfregeln (29 Stücke mit Noten aus seiner Ablage und dem Testset, 2232 Akkorde, ohne Vorgaben): «Quinte fehlt» 128 → 47, «langer Ton akkordfremd» 6 → 10, «Stimmüberschneidung» 16 → 20, «Terzverdopplung» 3 → 9, Griffe über der Grenze 0 → 3. Nicht angehört.

## 16. Asteriskus (01.01.2027, Build 529)

Frage Matthias (Introitus «Cogitatiónes \* Cordis ejus»): Ist «\*» als Pause zu werten?

**Regeln:** Der Asteriskus zeigt einen Sängerwechsel an (Ende der Intonation, Einsatz des Chors; «\*\*» = alle). Pausen stehen in der Vaticana allein in den Divisiones (Vorrede zum Graduale). Ward, «Gregorian Chant»: beim Agnus Dei ausdrücklich keine Pause
zwischen Kantoren und Chor. «The Technique of Gregorian Chironomy» (Esto mihi): Die Kantoren verdoppeln den letzten Ton, damit der Chor einsetzen kann; in der Wiederholung, wenn alle singen, nicht. Nur in der Psalmodie (Mittelzäsur) bedeutet «\*» selbst eine Pause, dort steht auch ein Strich.

**NOH, 31 Stücke an der Intonation angesehen:** 26 mit Strich am «\*» (meist Viertelstrich, bei Resurrexi, Ad te Domine, Alleluja und Os justi halb), 5 ohne: Puer natus, Requiem aeternam, Laetare, Adorate Deum, Nemo te. Wo der Choraldruck vorlag und einen Strich hat, hat ihn auch die NOH (z. B. Dominus dixit, Gaudeamus, Ad te levavi, Terribilis).
Bei Adorate Deum hat auch der Choral keinen. **Cogitationes ist der Sonderfall:** kein Strich in Matthias' Choraldruck, aber ein Viertelstrich in der NOH (S. 135), mit Vierteln im Akkord davor und neuem Akkord danach. Bei einem späteren «\*» (Wiedereinsatz des Chors, «pedum \* tuórum») und bei «\*\* sempitérnam» ohne Strich im Choral setzt sie keinen.

**Umsetzung:** kein Automatismus, sondern ein Schalter je Stück (`clState.starBar`, `clStarBars` in `010-gabc-parsen.js`), Vorgabe aus. Er wirkt nur am ersten «\*» eines Stücks bzw. nach einem Doppelstrich, vor dem ersten halben/ganzen Strich und nur, wenn kein Strich dasteht. Er gilt wie eine Divisio minima, hebt aber ein ♭ nicht auf.

**Grenzen:** Choraldrucke nur bei einem Teil der 31 Stücke verglichen; klanglich nicht geprüft.

## 17. Vorzeichnung im Modus II (01.01.2027, Build 531)

Anlass: Matthias, Sanctus XII auf Fis: Notator 4♯ (dorisch), seine NOH-Vorlage 3♯. Die h-Stufe kommt im Stück nur einmal vor, als b.

**NOH, 42 Stücke mit Finalis D angesehen** (Vorzeichen gegen Schlusston):

| | b in der Vorzeichnung | dorisch |
|---|---|---|
| Modus II ohne h in der Melodie | **14**: Sanctus XI, Sanctus XII, Agnus XII, Stabat Mater, Salve sancta Parens, Terribilis, Vultum tuum, Me exspectaverunt, Jerusalem surge, Veni et ostende, Fac mecum, Cum invocarem, Mihi autem nimis, Multitudo | 8: Dominus dixit, Ecce advenit, Cibavit, Dominus illuminatio, Dies sanctificatus (Alleluja), Aufer a me, Mihi autem absit, Ipse invocabit |
| Modus I (mit und ohne b) | 1: Ego autem cum justitia | **19**, auch wo die Melodie nur b hat (Dedit mihi, Panis quem ego, De ventre …) |

In den acht «dorisch» notierten Stücken des Modus II setzt die NOH das b meist einzeln vor die Note – der Satz klingt also auch dort mit b.

**Umsetzung** (`clIsD2` in `clBaseKeyFifths`): Modus 2 angegeben, Finalis D, kein h in der Melodie → 1♭. Modus I bleibt wie bisher (ab drei b und deutlicher Mehrheit 1♭, Build 484). Ohne Modusangabe gilt die Regel nicht, weil I und II dann nicht zu unterscheiden sind.

**Wirkung:** Der Satz verwendet jetzt B-Dur und g-Moll statt G-Dur und h-Stufe. In fünf Stücken von Matthias ändern sich automatische Akkorde (Sanctus XII 6 von 48, Agnus XII 16 von 44, Sanctus XI 24 von 60, Dominus dixit 14 von 63, Dies sanctificatus 14 von 44); alle 42 Handvorgaben bleiben. Einzelne Vorzeichen: Dominus dixit 11 → 0, Dies sanctificatus 10 → 0.

**Offen:** Modus I mit vielen b und ohne h (in der NOH je ein Beleg dafür und dagegen). Entschieden ist seit Build 541 nur ein Fall: Antiphon mit Psalmversen und Stichwort, b nur in der Mediante der Verse → dorisch (`clIsD1Psalm`; NOH 241 und 243, Pueri Hebraeorum auf F mit 3♭). **Klanglich nicht geprüft.**

## 18. Grundton bei Stücken mit Psalmvers (Build 536, 01.01.2027)

Anlass: Matthias, Nos autem (Modus IV): viele aufgelöste cis. Oben rechts stand «transponiert F → G». Notator nahm die letzte Note des Stücks als Grundton; das war das F des wiederholten «Nos autem». Die Modus-IV-Regeln (Abschnitt 14) griffen deshalb nicht.

**Regel** (`clFinalis`): Ist ein Modus angegeben und die letzte Note nicht dessen Finalis, gilt die letzte Note vor «Ps.»/℣ – wenn sie die Finalis ist. Sonst wie bisher die letzte Note.

**Messung** (GregoBase-Abzug 2019, 8278 Stücke mit Modus): Bei 269 von 646 Introiten ist die letzte Note nicht die Finalis (Psalmton, E u o u a e, wiederholter Anfang), in 248 davon liefert die Regel sie; Responsorien 146 von 201. Andere Gattungen kaum betroffen.

| Modus (Introitus, Responsorium) | Stücke | fremde Vorzeichen in der Begleitung vorher | jetzt |
|---|---|---|---|
| I | 78 | 416 | 40 |
| II | 20 | 136 | 0 |
| III | 140 | 38 | 17 |
| IV | 42 | 521 | 19 |
| V / VI | 49 / 22 | 62 / 7 | 281 / 68 |
| VII / VIII | 19 / 24 | 0 / 19 | 0 / 0 |

Im Modus V/VI gilt jetzt die b-Regel (3.4, Abschnitt 12). Die NOH macht es gleich: Justi decantaverunt und Domine in tua misericordia (beide auf Es, 2♭) haben einzelne As in der Begleitung, wo die Melodie keines hat.

**Nos autem gegen die NOH** (zwei Fassungen, 0270 auf Fis mit 2♯, 0632 untransponiert): gleiche Vorzeichnung. Die fünf ♮ der Melodie (Dómini, Christi, salus, resurrectio, liberati) stehen im Choral als b und bleiben. In der Begleitung setzt die NOH selbst einzelne ♮.

**Wiederholter Anfang** («Nos autem.» am Schluss, `clStichwort`): dieselben Akkorde wie am Anfang, wie in beiden NOH-Fassungen. **Beginn im Modus IV:** Dreiklang auf dem Anfangston oder Schlussakkord statt des phrygischen e-Moll [auf Fis: fis-Moll].

**Gespeicherte Stücke:** Grundton und gewählte Akkorde werden beim Laden einmal umgerechnet (`clFinalMigrate`, `finV: 2`); Tonhöhe und Handvorgaben bleiben. Automatische Akkorde ändern sich. **Klanglich nicht geprüft.**

## 19. Modus IV auf H notiert; Beginn und Schlüsse (Build 537, 01.01.2027)

Anlass: Matthias, Kyrie XVIII auf Fis: «Tonart und Akkorde passen nicht so richtig.»

**Vorzeichnung: richtig.** 30 Stücke im Modus III/IV stehen im Druck auf H statt E (Kyrie XV und XVIII, Sanctus und Agnus I, Dilexisti …), weil ihr fünfter Ton oft f ist. Die NOH behält dieses f: Kyrie XVIII auf A mit 2♭, Kyrie XV auf Fis mit **1♯** – nicht 2♯. Nur die Bezeichnung «lokrisch» war irreführend; die Auswahl zeigt jetzt «III./IV. Ton».

**NOH 1233 (Kyrie XVIII), auf Fis umgerechnet:**

| Stelle | NOH | Notator vorher | jetzt |
|---|---|---|---|
| Beginn «Kýrie» (g g fis) | e-Moll, 5 von 5 | C-Dur | e-Moll |
| Schluss der Anrufung | h-Moll, 9 von 9 | h-Moll | h-Moll |
| Akkord davor | C-Dur⁶, a-Moll⁶, G-Dur⁶ oder Bass liegt auf H; a-Moll in Grundstellung **0** | a-Moll in Grundstellung, 4 von 4 | e-Moll⁶, a-Moll⁶ |

**Regeln (nur Modus IV angegeben):** Beginn mit dem Akkord unter der Finalis (untransponiert d-Moll) oder dem Schlussakkord; ersetzt «Dreiklang auf dem Anfangston» aus Abschnitt 18. Am Doppelstrich auf der Finalis der Schlussakkord statt C-Dur (`strich`). Vor dem Schlussakkord nicht der Molldreiklang eine Stufe tiefer in Grundstellung (`stufe`).
Die bewegliche Stufe für Zusatzvorschläge im Akkordmenü ist bei Finalis H f/fis statt h/b.

**Wirkung** (286 Stücke im Modus IV): auf E 444 von 12 288 Akkorden anders, auf H 35 von 391; andere Modi unverändert. **Klanglich nicht geprüft.**

## 20. Zeilenwechsel ist kein Akkordwechsel (Build 538, 02.01.2027)

Anlass: Matthias, Victimae paschali: «Ich will nicht, dass ein Zeilenwechsel automatisch zu einem neuen Akkord führt.» Bisher begann jede Zeile fest mit einem neuen Akkord, der sich nicht anbinden liess; der Satz hing damit von der Blattbreite ab.

Jetzt zählt für die Einteilung nur die Musik (Anfang, Trennstriche, Wörter, Notenlängen). Ein Akkord über zwei Zeilen wird in Teilen gezeichnet (`clLowParts`, `nt._low`), mit Bindebogen am Zeilenende und -anfang; Wiedergabe und MusicXML halten ihn durch. Eine eigene Akkordwahl am Zeilenanfang aus älteren Ständen behält ihren Akkordbeginn.

**Wirkung** (414 GregoBase-Stücke): Akkordwechsel auf einer einzelnen Achtel 2.48 → 1.36 je 100 Akkorde, lange akkordfremde Töne 0.49 → 0.21; übrige Werte praktisch gleich. Ohne Zeilenumbruch ist der Satz in allen Testfällen unverändert. **Klanglich nicht geprüft.**
