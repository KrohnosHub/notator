# KI-Proxy für «PDF lesen» und «Liedtext lesen» (Testphase)

Testpersonen lesen PDFs ohne eigenen API-Key und ohne Kosten. Der Anthropic-Key liegt nur im Cloudflare Worker
`notator-ki-proxy`; auch «Klassisch › Liedtext vom Blatt lesen» läuft darüber (seit Build 495, gleiche Grenzen, Worker unverändert). Notator erkennt selbst, ob der Worker läuft. Code: `workers/ki-proxy/worker.mjs`, App: `src/js/2-choral/171-ki-zugang.js`,
Test: `node tests/ki-proxy.test.js`.

**Grenzen (Entscheid Matthias 23.12.2026):** CHF 20 je Person und Monat, CHF 40 über alle – was zuerst erreicht ist. Neuer Monat
(Schweizer Zeit) = neues Guthaben. Matthias' eigener Key im Browser geht vor und zählt hier nicht mit.

## Einmal einrichten (PC, ca. 15 Minuten)

1. **Anthropic Console:** eigenen Key nur für diesen Zweck anlegen (z. B. «notator-proxy») und dort zusätzlich eine Monatsgrenze
   setzen, falls angeboten. Das ist das zweite Netz neben den Grenzen im Worker.
2. **Cloudflare → Workers & Pages → Create application → Start with Hello World:** Name genau `notator-ki-proxy`, *Deploy*.
   Die Adresse muss `https://notator-ki-proxy.matthias-krohn.workers.dev` lauten (steht so in der App und in der CSP).
3. **Cloudflare → D1 SQL database → Create Database:** Name `notator-ki`. Tabellen legt der Worker selbst an.
4. **Worker → Bindings → Add binding → D1 database:** Variable name `DB`, Datenbank `notator-ki`.
5. **Worker → Settings → Variables and Secrets → Add**, jeweils Typ *Secret*, danach *Deploy*:
   - `ANTHROPIC_API_KEY`: der Key aus Schritt 1
   - `TESTER`: Google-E-Mails der Testpersonen, mit Komma getrennt
   - `ADMIN`: deine Google-E-Mail (du siehst dann in Notator den Verbrauch aller)
6. **Worker → Edit code:** Inhalt von `worker.js` durch `workers/ki-proxy/worker.mjs` ersetzen, speichern und deployen.
7. **Prüfen:** `https://notator-ki-proxy.matthias-krohn.workers.dev/status` zeigt `{"ok":true}`. Danach in Notator «PDF lesen» öffnen:
   Es erscheint «Mit Google anmelden».

**Google Cloud Console:** Steht die App dort auf «Testing», müssen die Testpersonen zusätzlich unter *Audience → Test users* eingetragen
sein (höchstens 100) – das gilt schon für die Drive-Anmeldung. Ob sie auf «Testing» steht, ist nicht geprüft.

## Betrieb

- **Person hinzufügen/entfernen:** Secret `TESTER` neu setzen (ganze Liste). Die Liste nie ins Repo schreiben – es ist öffentlich.
- **Grenzen ändern:** Variablen `LIMIT_PERSON_CHF` (20), `LIMIT_GESAMT_CHF` (40). `0` sperrt sofort alles.
- **Umrechnung:** `CHF_PRO_USD` (0.94) = Kurs von rund 0.87 (Dezember 2026) plus 8.1 % MWST, vorsichtig gerechnet. Bei grossen Kursänderungen anpassen.
- **Preise/Modell:** `MODELLE` im Worker und `PG_MODEL`/`PG_PRICE` in `174-pdf-lesen-neu.js` immer zusammen ändern, sonst «Ungültige Anfrage».

## So hält die Grenze

Vor jedem Aufruf wird der höchstmögliche Betrag (rund CHF 0.11) in derselben Datenbank-Anweisung geprüft und reserviert, danach durch den
tatsächlichen ersetzt (gemessen rund 0.01 USD je Seite). Gleichzeitige Aufrufe können die Grenze deshalb nicht überschreiten; dafür
bleiben die letzten rund 11 Rappen ungenutzt. Fehlerantworten kosten nichts; bricht die Verbindung mitten im Aufruf ab, bleibt die Reservation stehen.

## Datenschutz

Der Worker erhält ein Google-Token nur mit `openid email` – kein Drive-Zugriff. Gespeichert werden E-Mail, Zeitpunkt, Token-Zahl und
Betrag, keine Bilder oder Texte. Die Textzeilen der PDF-Seiten gehen an Anthropic; die App weist darauf hin.
