# KI-Proxy für «PDF lesen» und «Liedtext lesen» (Testphase)

Testpersonen lesen PDFs ohne eigenen API-Key und ohne Kosten. Der Anthropic-Key liegt nur im Cloudflare Worker
`notator-ki-proxy`; auch «Klassisch › Liedtext vom Blatt lesen» läuft darüber (seit Build 495, gleiche Grenzen, Worker unverändert). Notator erkennt selbst, ob der Worker läuft. Code: `workers/ki-proxy/worker.mjs`, App: `src/js/2-choral/171-ki-zugang.js`,
Test: `node tests/ki-proxy.test.js`.

**Grenzen (Entscheid Matthias 23.12.2026):** CHF 20 je Person und Monat, CHF 40 über alle – was zuerst erreicht ist. Neuer Monat
(Schweizer Zeit) = neues Guthaben. Matthias' eigener Key im Browser geht vor und zählt hier nicht mit.

**Stand 27.12.2026: eingerichtet und in Betrieb.** `/status` meldet `{"ok":true}`; Matthias hat das Lesen in einem privaten Fenster (ohne eigenen Key) geprüft.

| Was | Wo |
|---|---|
| Worker | `notator-ki-proxy` → https://notator-ki-proxy.matthias-krohn.workers.dev/status |
| Einstellungen, Secrets, Bindungen | https://dash.cloudflare.com/?to=/:account/workers/services/view/notator-ki-proxy/production/settings |
| Datenbank | D1 `notator-ki`, Bindung `DB` |
| Secrets | `ANTHROPIC_API_KEY`, `TESTER`, `ADMIN` (Werte nach dem Speichern nicht mehr lesbar) |
| Google-Testnutzer | https://console.cloud.google.com/auth/audience?project=689606502893 |
| API-Keys, Ausgabengrenze | https://platform.claude.com (Konto von Matthias) |

## Neue Person zulassen

Vollständige Anleitung mit Links: Schola-Planer → Verwaltung → «Mitglieder» → «Anleitung: Mitgliedern Zugriff geben» (seit Planer-Build 127). Kurz:

1. **Google Cloud Console:** Google-E-Mail als Testnutzer eintragen (höchstens 100), sonst ist keine Anmeldung möglich.
2. **Schola-Planer:** Person hinzufügen; für das Lesen von Blättern «KI» ankreuzen, dann «KI-Liste kopieren».
3. **Cloudflare → Settings → Zeile `TESTER` → Stift → «Rotate»:** Liste einfügen → «Deploy». Der neue Wert **ersetzt** die ganze Liste.
   Erlaubte Trennzeichen: Komma, Leerzeichen, Strichpunkt, Zeilenumbruch. Gross-/Kleinschreibung egal.
4. Die Person öffnet Notator → «PDF lesen» → «Mit Google anmelden». Einen Zugang zur Anthropic Console braucht sie nicht.

**Entfernen:** an denselben drei Stellen. Die E-Mail-Liste nie ins Repo schreiben – es ist öffentlich.

## Neu einrichten (falls je nötig, ca. 15 Minuten)

1. **Anthropic Console:** eigenen Key nur für diesen Zweck anlegen (z. B. «notator-proxy»). Ein eigener Workspace ist nicht nötig. Als zweites Netz neben den Grenzen im Worker
   eine Monatsgrenze setzen oder nur begrenzt Guthaben aufladen, ohne automatisches Nachladen (so macht es Matthias).
2. **Cloudflare → Storage & databases → D1 → «Create Database»:** Name `notator-ki`. Tabellen legt der Worker selbst an.
3. **Workers & Pages → Create application → «Start with Hello World!»:** Name genau `notator-ki-proxy` (die Adresse steht so in der App und in der CSP), «Deploy».
4. **Worker → Settings → Bindings → «Add binding» → D1 database:** Variable name `DB`, Datenbank `notator-ki`.
5. **Worker → «Edit code»:** ganzen Inhalt durch `workers/ki-proxy/worker.mjs` ersetzen, «Deploy».
6. **Worker → Settings → «Runtime variables and secrets» → «Add variable»**, jeweils «Secret» angekreuzt, danach «Add … and deploy»:
   - `ANTHROPIC_API_KEY`: der Key aus Schritt 1
   - `TESTER`: Google-E-Mails der Testpersonen
   - `ADMIN`: Google-E-Mail von Matthias, also das Konto, mit dem er sich in Notator anmeldet (sieht den Verbrauch aller; muss nicht zusätzlich in `TESTER` stehen)
7. **Prüfen:** `/status` zeigt `{"ok":true}` (`false` = ein Secret oder die Datenbank fehlt). Danach in einem privaten Fenster «PDF lesen» → «Mit Google anmelden»;
   im normalen Fenster geht der eigene API-Key vor, dann erscheint der Knopf nicht.

## Betrieb

- **Code geändert** (`worker.mjs`): von Hand in «Edit code» einfügen und deployen; es gibt keine automatische Übernahme aus dem Repo.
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
