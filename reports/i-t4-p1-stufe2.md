# I-T4 · P1 Stufe 2 (dauerhafter Worker), Tooltip-Fix, pmm-Messung — Bericht

Branch `feature/truchet-quarter` (kein Push, Merge, Rebase). Commits: `7f3f32e5` Stufe 2 · `21939595` Tooltip-Fix · `23229db1`/`efd92a22` Plan Nachweis ([i-t4-p1-nachweis-plan.md](i-t4-p1-nachweis-plan.md), **Freigabe offen**).

## 0 · Server (Port 18775, ohne Cache)
```
cd /Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree
python3 tools/truchet/serve-nocache.py
```
Der Server liest den Arbeitsstand dieses Worktrees; er liefert die neue Stufe 2 sofort aus. Seite hart neu laden.

## 1 · Stufe 2: was geändert ist
- `core/truchet-worker.js`: ein Problemzustand (`job`) bleibt zwischen Nachrichten erhalten; neue Geometrie (anderer `geometryKey`) verwirft ihn. Jede Antwort trägt die laufende Nummer der Anfrage.
- `core/truchet.js`: **ein** dauerhafter Worker (Pool 1) statt eines Workers je Versuch. Ende des Workers bei: Abbruch („Abbrechen“), Fehler/totem Worker, Truchet aus, `restore()`, Rollback, Formwechsel, **60 s Leerlauf**. Nach einem fertigen Versuch bleibt er am Leben.
- **Speichergrenze:** die Zwischenspeicher des Problemobjekts im Worker (`ranks`, `imageTypes`, `types`) werden nach einem Auftrag geleert, wenn zusammen **mehr als 2 000 Einträge** vorliegen (geschätzt ≤ 4 MB). Leeren nur zwischen Aufträgen, es ändert nie ein Ergebnis oder einen Status, nur die Rechenzeit (Messung: Hex, n = 2, frei, alle 42 Gruppen: Höchststand 4 199 Einträge, zweimal geleert, Ergebnisse unverändert).
- **Veraltete Antworten:** Antworten mit anderer laufender Nummer, für einen anderen Zustand oder Versuch werden verworfen. Ein laufender Auftrag ist nicht unterbrechbar; ein neuer Versuch beendet den Worker und startet kalt (wie bisher).
- Sitzung und Export: keine neuen Felder. `Truchet.workerStats()` ist nur ein Prüfzugang.

## 2 · Abnahme
### Identität (Status, `quarterResult` ohne `searchMs`, Farbe, Geometrie, SVG; je Fall)
Referenz = `8a7cf875` (separat ausgecheckt, Port 18776), alle drei Läufe im selben Chrome.
| Matrix | Fälle | neu synchron | neu im Worker (dauerhaft) |
|---|---|---|---|
| Hex (4 Motive) | 2 016 | identisch¹ | identisch |
| Dreieck 2a | 288 | identisch | identisch |
| Dreieck 2b-Kern | 624 | identisch | identisch |
| Quadrat I-T3 + Drehling | 2 016 + 336 = 2 352 | identisch | identisch |
Hex-Zeilen vergleichen auch den Tooltip-Text; er ist beim Referenzlauf in 180 Zeilen leer (Oberfläche war beim Auslesen noch nicht aktualisiert) und sonst gleich, alle übrigen Felder ohne Abweichung.
¹ Im ersten synchronen Lauf lieferten 504 Zeilen (Hex „lage1“) den Status „Cannot read properties of undefined (reading 'x')“. Eine Wiederholung dieses Teils allein (504 Zeilen) war identisch zur Referenz; die Ursache der Störung beim ersten Lauf (sieben Tabs gleichzeitig, Seitenstart) ist nicht geklärt. Der Worker-Lauf und der Wiederholungslauf zeigen sie nicht.
Dazu: Hex 2 016, Dreieck, Quadrat im Worker im Betrieb **mit** verschachtelten Gruppen- und Seedwechseln (die Matrizen laufen gruppenweise mit allen Seeds nacheinander in demselben Worker).
- Truchet aus, 60 Szenen (PNG und SVG): **60/60** identisch zu `8a7cf875` und zu `114a100a` (alle im selben Chrome; mit einem früheren Chrome-Profil unterschieden sich nur die PNG-Hashwerte zur alten Referenzdatei, SVG gleich).
- Tests `node --test tools/truchet/*.test.cjs`: 25 grün, 5 rot, **dieselben fünf** (Nr. 8, 20, 21, 26, 27). (a) historisch/(b) freigegebene Hunks wie nach 2b; Nr. 20 ist länger um die neuen freigegebenen Dateien dieser Stufe (Berichte, Messskripte): (b). Kein (c). Guard gegen `114a100a`: `core/export.js`, `core/tiling.js`, `core/truchet-worker.js`, `core/truchet.js`, `sketch.js`. `git diff --check` sauber. Keine Änderung an Tests, Baselines, Goldens.

### Verhalten (`tools/truchet/i-t4-p1-stufe2-verhalten.mjs`, 11 Prüfungen, alle bestanden, jeweils gegen den Synchronlauf derselben Konfiguration)
| # | Prüfung | Ergebnis |
|---|---|---|
| T1 | derselbe Worker bedient drei Versuche (laufende Nummer 1, 2, 3) | ok, Ergebnisse gleich |
| T2 | 14 Wechsel (Seed/Gruppe/Größe/Anschluss) im Abstand 4–24 ms | Endzustand = Referenz der letzten Eingabe, kein offener Auftrag |
| T3 | Abbruch während der Suche | „abgebrochen“, Worker beendet; Neustart mit anderem Seed kalt und gleich |
| T4 | Geometrieänderung zwischen zwei Versuchen (dasselbe Gitter, anderes Motiv) | Ergebnis = Referenz des neuen Motivs |
| T5 | kein `Worker` (Konstruktor entfernt) | Ersatzlauf, gleiches Ergebnis |
| T6a/b | toter Worker im Leerlauf / mitten im Lauf | verworfen und neu erzeugt bzw. Ersatzlauf, gleiches Ergebnis |
| T7/T8 | Größenwechsel im selben Worker; Truchet aus | gleich; Worker beendet |
| T9 | Hex pg_a0, n = 2, frei (Suchlimit-Fall) | bleibt „limit“ im Worker; Seedwechsel 62 ms statt 7,9 s |
| T10 | 62 s Leerlauf | Worker beendet, danach neuer Worker, gleiches Ergebnis |
Bestehende Worker-Abnahme (`i-t4-worker-abnahme.mjs`, Quadrat und Hex): alle Punkte wahr (Rundlauf, Abbruch, Fallback, Export), längste Aufgabe im UI-Thread 91 ms, Zeitgeberverzug ≤ 92 ms.
Gefundener Randfall (kein Fehler): Direkt nach dem Einschalten legt die erste Zeichnung Flächenzuweisungen der Basis an; das ändert den Geometrieschlüssel, deshalb rechnet der erste Seedwechsel in dieser Sekunde einmal kalt, danach nicht mehr (Test wartet darauf).

### Zeit (Worker-Betrieb, Ergebnis-Cache der Stufe 1 aus; alt = `8a7cf875`, neu = jetzt; Median einer Messung, ms)
| Fall | kalt | andere Gruppe | Wiederkehr | Seedwechsel | Seed zurück |
|---|---|---|---|---|---|
| Hex pg_a0/pm_a0 Lage 1, n = 2, frei (Suchlimit) | 7 919 → 7 852 | 7 677 → 7 333 | 0 → 0² | **7 898 → 42** | 7 709 → 45 |
| Hex n = 2 / 3 / 4 (Motiv frei) | 93→97 / 70→73 / 109→113 | 28→15 / 29→12 / 30→12 | 47→20 / 66→21 / 103→27 | 57→31 / 79→34 / 112→36 | 46→20 / 65→20 / 89→14 |
| Dreieck n = 2 / 3 / 4 / 5 | 123→123 / 164→162 / 266→267 / 404→403 | 24→8 / 28→13 / 35→18 / 68→39 | 118→57 / 161→52 / 262→87 / 401→147 | 133→72 / 239→127 / 393→229 / 614→358 | 92→30 / 162→50 / 261→87 / 400→148 |
| Quadrat n = 2 / 4 / 8 | 88→88 / 98→105 / 134→137 | 84→13 / 91→20 / 119→48 | 83→13 / 90→20 / 119→48 | 85→15 / 94→24 / 129→57 | 85→15 / 94→24 / 131→56 |
² mit Ergebnis-Cache der Stufe 1 an: 0 ms.
Erwartungsgemäß ändert Stufe 2 den ersten Lauf nicht; Wiederkehr, Seedwechsel und Gruppenwechsel sind 1,5–5× schneller, der Suchlimit-Fall Seedwechsel **190×**. Status und Ergebnisse je Fall gleich zu alt (Zeitmessung: Status und Signatur 200/200 identisch).
**UI-Block:** Hauptseite beim Auftrag im Worker ≤ 2,7 ms (alt 2,6); im synchronen Ersatzpfad (nur ohne Worker) höchstens 205 ms, wie bisher.

## 3 · Tooltip-Fix (`21939595`, nur `ui-truchet.js`, `ui-i18n.js`, de/en)
- Die feste Zeile „Anker: Zentrum der Ausgangsmasche“ (Dreieck) steht nur noch **ohne** Ergebnis und lautet „Anker: Symmetrieelement (bei p1: Schwerpunkt der Ausgangsmasche)“. Mit Ergebnis nennen die Zeilen darunter den tatsächlichen Anker.
- „Zentrum um X px versetzt“ heißt jetzt „Symmetrieelement X px vom Schwerpunkt der Ausgangsmasche versetzt (in der Masche)“ (Versatz in der Masche). Die Ansichtszeile heißt „Ansicht zentriert auf … (Ansichtsverschiebung X / Y px)“. Beispiel (pgg_a0): „pgg_a0 → pgg_a0 · Symmetrieelement 34.64 px vom Schwerpunkt der Ausgangsmasche versetzt (in der Masche) · Ansicht zentriert auf das Symmetrieelement (Ansichtsverschiebung 30 / 0 px)“.
- Auswirkung auf Status und Ergebnisse: keine (alle Matrizen oben ohne Tooltip-Zeile verglichen; Statuslogik unverändert).

## 4 · pmm in allen drei Formen (264 Messungen je Stand; Seed 5 kalt, Seed 17, Wiederholung)
Vollständige Tabelle und Zeitaufteilung: [i-t4-p1-nachweis-plan.md](i-t4-p1-nachweis-plan.md), Abschnitt 1.
- **Langsamster Fall: Hex pmm_a0 (b30, a60 ebenso), Lage 1, n = 4, frei: 12,3 s, Status „Suchlimit“** (n = 3: 11–12 s, ebenfalls „Suchlimit“). Alle übrigen pmm-Fälle (Quadrat pmm_s/d, Dreieck pmm_a0/b30/a60, Hex lückenlos, Hex n ≤ 2) liegen zwischen 20 ms und 1,6 s; Dreieck liefert in allen 24 Fällen „composition“ (nicht erfüllbar, 20–36 ms).
- **Wo die Zeit liegt (Hex pmm_a0 n = 3 frei, 12,6 s):** Nachweis (`hexImageType`) 87 %, Suche < 2 %, Müllsammlung 9 %. Bei fertigem Bild: Vorbereitung 27 ms, Suche samt Nachweis 1,4 s (n = 2), Übergabe 64–78 ms, Zeichnen 11–56 ms.
- **Mit Stufe 2:** Seedwechsel in diesem Fall 40 ms statt 11–12 s. Nur der erste Lauf je Gruppe bleibt langsam.

## 5 · Sichttest (Server wie in Abschnitt 0)
Hex-Szene: `http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c` → Truchet einschalten, **Anschluss frei**, Größe wie angegeben.
| # | Schritte | Erwartung | Fehlerbild |
|---|---|---|---|
| S1 | Gruppe **pg**, Richtung **a0**, Größe **2**, frei, Seed **5** | nach ≈ 8 s „nicht nachgewiesen“, Seite bleibt bedienbar, „Abbrechen“ sichtbar | App blockiert, anderer Status |
| S2 | danach Seed **6**, dann Seed 5, dann Seed 17 | Seedwechsel **ohne Wartezeit** (≈ 0,05 s), weiter „nicht nachgewiesen“ | erneut ≈ 8 s Wartezeit |
| S3 | danach Gruppe **pm a0** (neu), dann Seedwechsel | pm a0 erster Lauf ≈ 7 s, danach Seedwechsel sofort | jeder Seedwechsel wartet |
| S4 | Gruppe **pmm**, Richtung a0, Größe **3**, frei, Seed 5; dann Seed 6 | erster Lauf ≈ 11–12 s mit Status „nicht nachgewiesen“, Seedwechsel sofort | Seedwechsel wartet wieder 11 s |
| S5 | während S1 oder S4 **Abbrechen** | „Suche abgebrochen“, Seite bedienbar; Seedwechsel danach startet neu (kalt) | Hänger, altes Bild trotz neuer Eingabe |
| S6 | Dreieck (`…&shape=triangle`), Größe 4–5, Gruppe p1, Seed 1…10 schnell hintereinander (Pfeiltasten/Klicks) | Endbild gehört zum zuletzt eingestellten Seed; keine Zwischenbilder, die zu früheren Eingaben passen | Bild passt zu einem früheren Seed |
| S7 | Motiv ändern (Linie hinzufügen/entfernen), dann gleiche Gruppe/Seed | Bild des neuen Motivs | Bild des alten Motivs |
| S8 | 70 s nichts tun, dann Seed ändern | rechnet normal weiter (neuer Worker, erster Lauf kalt) | Fehlermeldung |
| S9 | Tooltip der gewählten Gruppe (Hex pgg_a0 oder Dreieck p2) | genau eine Ankerangabe; Zeile „Symmetrieelement X px vom Schwerpunkt … (in der Masche)“ und getrennt „Ansicht zentriert auf … (Ansichtsverschiebung …)“ | „Anker: Zentrum der Ausgangsmasche“ neben der Ansichtszeile |
| S10 | Dreieck-Sichttestseite 2b: `http://127.0.0.1:18775/tools/truchet/i-t4-dreieck-sichttest-2b.html` | wie im Bericht 2b | – |
Hinweis: Unmittelbar nach dem Einschalten kann der erste Seedwechsel einmal rechnen (Basisflächen werden beim ersten Zeichnen angelegt); danach schnell.

## 6 · Offene Punkte
- **Nicht in `feature/truchet-quarter` übernommen/gepusht** über die Commits hinaus: nichts gemergt, kein Push. (Die Arbeit liegt, wie die Ergänzung verlangte, direkt auf `feature/truchet-quarter`.)
- Nachweis-Beschleunigung: nur Plan, Freigabe offen.
- Im ersten synchronen Matrixlauf traten bei 504 Zeilen „reading 'x'“-Fehler auf, die sich nicht reproduzieren ließen (Abschnitt 2).
- Prüfwerkzeuge: `TRUCHET_WORKER=1` lässt die Matrizen im Worker laufen; Referenzcheckout `8a7cf875` liegt als abgetrennter Worktree im Scratchpad (nicht im Repo-Branch).
