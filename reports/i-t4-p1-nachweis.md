# I-T4 P1 · Nachweis-Beschleunigung (a) · Fehler „reading 'x'"

Stand: Branch `feature/truchet-quarter`, Commits `8f7455ec` (Testserver) und `cc6e6c38` (Nachweis (a)). Nichts gepusht, nichts gemergt.
Geändert: nur `core/truchet.js` (Worker-Datei unverändert). Keine Änderung an Tests, Baselines, Goldens, Session- oder Exportfeldern.

## 1 · Fehler „reading 'x'" (zuerst geklärt)
- **Befund: Treiber-/Server-Artefakt, kein Produktfehler.** Ursache: der Python-Testserver (`serve-nocache.py`) hatte Listen-Backlog 5. Bei mehreren gleichzeitig startenden Seiten wurden Skriptanfragen mit `ERR_CONNECTION_RESET` abgewiesen; die Seite war halb geladen, Matrixskripte lasen dann `x` von nicht vorhandenen Objekten.
- Gegenprobe auf `8a7cf875`, `6770e01e`, `2127185c`: gleiches Verhalten bei gleichzeitigem Start, also unabhängig vom Produktcode.
- Fix (Commit `8f7455ec`): `request_queue_size=256`, `daemon_threads=True`; Treiber warten auf Bereitschaft (`waitReady`), Repro `i-t4-start-gleichzeitig.mjs`. Danach 0 Auffälligkeiten in 84 Tab-Starts.

## 2 · Prototyp-Messung (Schritt 1)
Kaltzeit bis Bild, Hex Lage 1, frei, Seed 5 (Prototyp, Mittel aus Einzelläufen):

| Fall | vorher | (a) |
|---|---|---|
| pmm_a0 n=3 | 11,8 s | 3,5 s |
| pg_a0 n=2 | 7,9 s | 2,5 s |
| pmm n=2 | 1,5 s | 0,71 s |
| Kontrolle lückenlos n=3 | 0,355 s | 0,263 s |

- Anteil `hexImageType` an der Lösungszeit nach (a): ca. 95 % (3335 von 3503 ms bei pmm n=3); darin hexDetect 2617 ms, hexTrace 1812 ms.
- Besuche im Scan: pmm n=3 54 (alle cmm, nichts beschnitten), n=4 33, pg_a0 n=2 121 (alle mit Rangschranke > 0).

## 3 · Entscheidung
- **(a) umgesetzt**: je Primitiv und n einmal Träger, Ereigniszeiten und Zähler; je (Platz, Zustand) Teilsummen; bewegte Primitive je Abbildung gemerkt; Gleichheitsprüfungen (`.key`) bilden nur den Schlüssel. Rechnung, Reihenfolge, Budgetzähler unverändert.
- **(d) nicht umgesetzt.** Grund: Die Kandidaten, die das Limit verursachen, gehen alle durch die Typbestimmung, deren Ergebnis die laufende Schranke `score` für spätere Kandidaten setzt. Bitgleich ist ein Aufschieben nur, wenn aufgeschobene Kandidaten beim nächsten Kandidaten mit Schranke > 0 und am natürlichen Ende aufgelöst, bei „limit" verworfen werden. Das wäre ein Eingriff in die Suchlogik mit eigenem Beweisbedarf; Gewinn nur in den Limitfällen pmm n=3/4 (alle Schranken 0), nicht bei pg_a0 n=2 (alle > 0). Nicht prototypisch belegt, daher gemäß Auftrag nicht eingebaut. Vorschlag zur Freigabe: gesonderter Schritt (d) nur für Kandidaten mit Schranke 0.
- Speicherbegrenzung: `MEMO_LIMIT = 400000` Einträge über alle Merktabellen; Leerung zwischen zwei `hexTrace`-Aufrufen (nie mitten in einer Spur), ohne Statuswirkung. Die Worker-`trim()`-Grenze von Stufe 2 bleibt.

## 4 · Identitätsnachweis gegen `20424698`
Referenz-Checkout `20424698` gegen neu, je synchron und im Worker (`TRUCHET_WORKER=1`), dieselben Treiber:

| Matrix | Fälle | Ergebnis |
|---|---|---|
| Hex (Drehling, frei, Lage 1, Lage 2) | 2016 | byteidentisch |
| Dreieck | 288 | byteidentisch |
| Dreieck 2b-Kern | 624 | byteidentisch |
| Quadrat | 2352 | byteidentisch |

Dateivergleich 95 Dateien synchron, 96 im Worker: 0 Abweichungen, auch roh (Status, Besuche, Budget, Geometrie, Belegung, Gruppe, Zeugenstufe, Farbe, SVG).
Grenzfälle: pmm_a0 n=3/4 und pg_a0 n=2 bleiben „Suchlimit" (limit/limit, Besuchszahl gleich); pmm n=2 bleibt pmm/Stufe 1; pg_a0 n=2 und pm_a0 bleiben limit, pmg_a0 ok.
Weitere Prüfungen: Verhaltenstest Stufe 2 **11/11**; Truchet-aus **60/60** identisch zur Referenz; `node --test tools/truchet/*.test.cjs` 25 grün, 5 rot, **dieselben** (Nr. 8, 20, 21, 26, 27: historisch bzw. freigegebene Hunks); `git diff --check` sauber; `guard.sh 114a100a` meldet nur bereits freigegebene Pfade.

## 5 · Zeiten (Worker, Hex Lage 1, frei, Seed 5; Gesamtzeit bis Bild)

| Fall | kalt alt | kalt neu | Seedwechsel alt → neu | Wiederholung |
|---|---|---|---|---|
| pmm n=3 | ca. 11,6 s | ca. 3,3–3,5 s | ca. 42 ms → 41 ms | 0 |
| pmm n=4 | ca. 12,1 s | ca. 3,9–4,2 s | ca. 41 ms → 41 ms | 0 |
| pmm n=2 | 0,66–1,5 s | 0,46–0,75 s | 0,15–0,17 s → 0,11 s | 0 |
| pg_a0 n=2 | 8,0 s | 2,6 s (Suche) | 42 → 41 ms | 0 |
| p6m n=1..4 | 0,23–0,59 s | 0,20–0,43 s | unverändert | 0 |
Der langsamste Kaltfall sinkt von ca. 12 s auf ca. 4 s. Er bleibt „Suchlimit" und liefert weiterhin kein Bild-Ergebnis; Statusänderung ist ausgeschlossen. Rest: Anker-Vorfilter in hexDetect (BigInt) und Sortierung/Läufe in hexTrace.

## 6 · Sichttest
Server (im Worktree):
```bash
python3 tools/truchet/serve-nocache.py 18775
```
Szene: `http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c`
1. Quadrat-Viertel/Hex einschalten, Größe 3, **frei**, Gruppe **pmm**, Seed 5, kalt (Seite frisch laden): Erwartet „Suchlimit" nach ca. 3–4 s (vorher ca. 12 s), Seite bedienbar. Dasselbe mit Größe 4.
2. Gruppe **pg**, Größe 2, frei, kalt: „Suchlimit" nach ca. 2,5 s (vorher ca. 8 s).
3. Seed ändern: Ergebnis nach unter 0,1 s, Status unverändert.
Nicht erwartet: ein Bild oder ein geänderter Status in 1–2; Hänger der Seite.
