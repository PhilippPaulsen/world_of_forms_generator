# I-T4 · P1 Rechenzeit — Plan (nur gelesen und gemessen, keine Produktivänderung)

Stand `6770e01e`. Messungen im Headless-Chrome 158, synchroner Pfad (`Truchet.configure` ohne Worker), Basisgröße 5, `performance.now()` um den Aufruf. Rohdaten im Scratchpad (`p1time*.jsonl`), nicht im Repo.

## 1 · Befund: wo die Zeit heute liegt
- `startWorker()` erzeugt **pro Versuch einen neuen Worker** (`core/truchet.js`), `solveJob()` baut dort `job.problem` neu. Der vorhandene Problem-Cache (`p.ranks`, `p.types`) lebt nur in diesem Worker und geht beim nächsten Versuch verloren. Ein Ergebnis-Cache auf der Hauptseite existiert nicht.
- Gemessene Einzelkosten (Median, ms). „kalt“ = erster Aufruf nach Truchet aus/an; „Wiederkehr“ = gleiche Konfiguration nach Wechsel auf eine andere und zurück, im selben Problem-Objekt; im Worker-Betrieb ist jede Wiederkehr dagegen wieder kalt.

| Form | n | kalt | andere Gruppe | Wiederkehr (im Problem) | Seedwechsel |
|---|---|---|---|---|---|
| Hex | 1 / 2 / 3 | 21 / 13 / 28 | 0,1 / 5 / 4 | 0,2 / 0,5 / 0,6 | 5 / 7 / 11 |
| Hex | 4 / 5 | 57–72 / 30 | 5 / 7 | 1 / 24–26 | 19–23 / 23–26 |
| Dreieck (frei) | 1 / 2 / 3 / 4 | 16 / 26 / 48 / 71 (max 135) | 0,5 / 2 / 5 / 13 | 0,1–0,3 | 6 / 20 / 40 / 60 (max 120) |
| Dreieck (frei) | 5 / 6 | 243 / 292 | 31 / 42 | 1 | 233 / 273 |
| Dreieck | 8 | 1,5 (Suchlimit) | – | – | – |
| Quadrat 65k | 2 / 4 / 8 | 60 / 49 / 53 | 0,3 / 0,7 / 2 | 0,2 / 0,8 / 2,5 | 1,6 / 3,3 / 10 |
- **Anteil der Suche** (`quarterResult.searchMs` gegen Gesamtzeit): Dreieck ≥ 99 %, Hex 90–95 % ab n = 2, Quadrat ≈ 0 %. Die kalten 50 ms beim Quadrat sind die Verfügbarkeitsschleife über alle 28 Varianten in `solveJob()`, nicht die Suche.
- Größenordnung: kein Fall im Kernbereich über 300 ms im synchronen Pfad. Gewinn ist deshalb vor allem **Wiederkehr-Latenz** (Gruppe A → B → A, Seed hin und zurück, Größe hin und zurück) und das Wegfallen von Worker-Start plus Problemaufbau.

## 2 · Vorschlag: Ergebnis-Cache pro Sitzung (Hauptseite)
- **Ort:** `core/truchet.js`, in `sync()` vor `startWorker()`/`solveJob()` und in der Annahme des Worker-Ergebnisses. Der Worker `core/truchet-worker.js` bleibt unverändert (freigegebener Altbestand).
- **Schlüssel:** der vorhandene `key` aus `sync()`: `sourceKey(sheet)` (Raster, Verbindungen, Ecken, Symmetriemodus, Größenfaktor, freie Knoten) + Gruppe + Seed + `geometryKey` (Größe, Kurventyp, `showFaces`, `lineStyle.visible`, `baseAutoFill`, Flächenzuweisungen der Basis) + `free`. Er enthält bereits alles, was `solveJob` liest; es kommt nichts Neues dazu.
- **Inhalt:** Ergebnisebene (Strukturkopie per `structuredClone`, weil `moveSheet`/Zeichnen die Ebene verändern) **oder** die Fehlermeldung (`limit`, `composition`, `seam`, `fixed`) plus `availability`. Fehlerstatus werden wörtlich gespeichert und wörtlich wiedergegeben.
- **Begrenzung:** LRU mit höchstens 12 Einträgen und einer Schätzgröße von höchstens ~8 MB (Summe aus Flächen- und Knotenzahlen der Ebenen); größere Einzelergebnisse werden nicht gespeichert. Leeren bei `configure({enabled:false})`, bei `restore()` und beim Sitzungswechsel. Kein Schreiben in Sitzung oder Export (keine neuen Sitzungsfelder).
- **Statusgarantie:** Der Cache liefert nur, was die Suche schon einmal geliefert hat, mit demselben Budget (`tick()` > 25 000 → `limit`). Hex `pg_a0`, n = 2, frei bleibt „Suchlimit“ (Test unten).

## 3 · „Nachweis auf einer Periode“ (offen, bitte präzisieren)
Ich kenne die genaue Fassung aus dem Übergabetext nur als Stichwort. Gemeint verstehe ich: Prüfungen (Naht-, Kompositions- und Symmetriebedingung) auf **einer** Periode der Platzmenge statt auf dem ganzen Ergebnis, wo das Ergebnis periodisch ist.
- Aus den Messwerten ist der mögliche Gewinn nicht ableitbar: Beim Dreieck ist die Suche ≥ 99 % der Zeit, beim Hex 90–95 %. Wie viel davon Nachweis (statt Suche) ist, trennt `searchMs` nicht.
- Vorschlag: **erst nur messen**: Zeitzähler um Suche und Nachweis getrennt in einer Testkopie (ohne Produktivänderung), dann die erwartete Ersparnis nennen. Ein Eingriff in die Suche selbst (Reihenfolge, Budget) wäre nur mit eigener Freigabe nötig, weil er den Status ändern könnte.

## 4 · Messung der Cache-Wirkung (Abnahme)
Je Form: kalt, Wiederholung, Seedwechsel hin/zurück, Gruppenwechsel hin/zurück, Größenwechsel; synchron und mit Worker; jeweils Median und Maximum, mit/ohne Cache. Zusätzlich die Kopierkosten (`structuredClone`) je Ebene.

## 5 · Status- und Bildgleichheit (Abnahme)
- Kernmatrizen Hex 2 016, Dreieck 288, Quadrat I-T3 2 016 + 336: zweimal hintereinander laufen lassen (zweiter Lauf aus dem Cache); **Status, `quarterResult` (ohne `searchMs`) und SVG-Primitiven je Fall identisch** zum Lauf ohne Cache.
- Hex `pg_a0`, n = 2, frei, Seed 5, Lage 1: bleibt `limit`, auch beim Cache-Treffer.
- Truchet aus: 60/60 PNG und SVG unverändert (Cache wird nie angelegt).
- Geometrie-, Farb-, Linien- oder Verbindungsänderung zwischen zwei Aufrufen: kein Treffer (Negativtests je Schlüsselteil).

## 6 · Dateiliste
- Ändern: `core/truchet.js` (Cache in `sync()` und Worker-Annahme).
- Neu: `tools/truchet/i-t4-p1-messung.mjs`, `tools/truchet/i-t4-p1-cache.test.cjs`, Bericht `reports/i-t4-p1.md`.
- Nicht ändern: `core/truchet-worker.js`, `core/forms.js`, bestehende Tests, Baselines, Goldens.

## 7 · Risiken
- Falscher Treffer, wenn ein Eingabeteil nicht im Schlüssel steht → Negativtest je Teil; im Zweifel Schlüssel erweitern, nicht Cache entschärfen.
- Gemeinsame Objekte zwischen Cache und `additionalLayers` → Strukturkopie bei Ablage und Abruf.
- Speicher → LRU und Größenobergrenze.

## 8 · Offene Einschränkungen aus N3
- Hex-Zeuge mit Anker ≠ [0,0]: nur künstlich belegt (Betragsgleichheit zum Löser, Testanker), nicht an einem echten Zeugen.
- Haarlinienprobe nachgebaut, nicht das Original.
- Truchet-aus-Korpus (60 Szenen) ist mein eigener, nicht der ursprüngliche.
- Zeilenvergleiche der Matrizen liegen im Scratchpad, nicht im Repo.
- Der Dreieck-Anker ist die gemessene Regel (Schwerpunkt + Basisvektoren), „Ecke 0“ nur der Spezialfall n durch 3.

## Freigabe
Bitte freigeben: (1) Ergebnis-Cache wie in 2, (2) bei 3 zuerst nur Messung. Bis dahin keine Codeänderung.
