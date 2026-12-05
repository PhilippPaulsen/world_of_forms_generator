# I-T4 · P1 Stufe 2 — Plan: dauerhafter Worker (nur Dokument, keine Codeänderung)

Stand `2a3ba38f` (Stufe 1 committet). **Freigabe nötig**, auch weil die Umsetzung eine kleine Änderung in `core/truchet-worker.js` braucht (freigegebener Altbestand, heute unverändert).

## 1 · Messung am langsamen Fall (Hex, Lage 1, Motiv 43e/97e/98i/99c, Basisgröße 5, n = 2, frei)
Synchroner Pfad, Chrome 158, jeweils Truchet-Ergebnis-Cache geleert.
| Schritt | Zeit | Status |
|---|---|---|
| p1, Seed 5 (baut das Problem) | 203 ms | ok |
| pm_a0, Seed 5 | 7 419 ms | Suchlimit |
| pg_a0, Seed 5 | 7 667 ms | Suchlimit |
| pg_a0, **Seed 6** (selbes Problem, selbe Gruppe) | **0 ms** | Suchlimit (aus `p.ranks`) |
| pmg_a0, Seed 5 | 1 418 ms | ok |
| pg_a0, Seed 5 erneut | 0 ms | Suchlimit |
| Truchet aus/an (Problem neu), pg_a0, Seed 5 | 7 859 ms | Suchlimit |
- **Befund:** Die Suche bricht beim Limit erst nach 120 teuren Bildtypbestimmungen (`hexImageType`, Grenze `max(32, ⌊480/n²⌋)`) ab, ~65 ms je Aufruf. Das dauert kalt ≈ 7,7 s. `p.ranks` (Schlüssel Gruppe und frei, **ohne Seed**) macht jede Wiederholung danach 0 ms, solange das Problem-Objekt lebt.
- **Heute im Worker-Betrieb:** Jeder Versuch startet einen neuen Worker und baut das Problem neu auf. Ein Seedwechsel bei pg_a0/pm_a0 kostet damit **wieder ≈ 7,7 s**, im synchronen Pfad 0 ms. Der Ergebnis-Cache aus Stufe 1 hilft nur bei identischem Schlüssel (Gruppe, Seed, Größe, frei), nicht beim Seedwechsel.
- Die 76 ms für diesen Fall im Bericht `i-t4-2a-zeichenzeit.md` stammen aus einer Matrix-Sitzung mit warmem Problem-Objekt, nicht aus einem kalten Start.

## 2 · Messung „Nachweis“ gegen „Suche“ (Profiler, pg_a0, n = 2, frei, 8 651 ms mit Profiler)
| Funktion | inklusiv | Anteil |
|---|---|---|
| `hexImageType` (Bildtyp je Kandidat: Nachweis) | 7 724 ms | 89 % |
| davon `hexTrace` (periodische Linienspuren, exakte BigInt-Rationalzahlen) | 5 410 ms | 62 % |
| davon `hexDetect` | 4 892 ms | 56 % (überlappt) |
| Eigenzeit: `hexTrace` 2 211, `gcd` 1 621, `event` 1 061, `affine` 811, GC 416 | | |
| `scan`/`visit` ohne Typbestimmung | ≈ 0,3 s | ≈ 4 % |
- Der Nachweis ist **fast die gesamte Zeit**, und er läuft bereits modulo der kürzesten parallelen Periode (`hexTrace`). Der Aufwand liegt in der BigInt-Arithmetik (`gcd`, `affine`, `event`), nicht in der Zahl der Perioden.
- „Nachweis auf einer Periode“ ist damit **als Messung entschieden**: Die Periode wird schon benutzt. Hebel wären (a) Zwischenergebnisse je Linienträger wiederverwenden, (b) ganzzahlige Schnellpfade vor BigInt, (c) das Limit (120) senken. (c) ändert den Status und ist ausgeschlossen. (a)/(b) brauchen eigenen Plan und Freigabe; nicht Teil dieses Plans.

## 3 · Entwurf
- **Ein** dauerhafter Worker (Pool-Größe 1), erzeugt beim ersten Versuch, gehalten in `core/truchet.js`. Eigener Problem-Zustand im Worker (`job` bleibt zwischen Nachrichten erhalten; `solveJob` baut das Problem schon neu, wenn `geometryKey` wechselt: `job.geometryKey!==geometryKey`).
- **Worker-Änderung (klein):** `core/truchet-worker.js` übergibt heute das Nachrichtenobjekt `data` als `job`. Neu: ein Objekt außerhalb von `onmessage`, in das Gruppe, Seed, frei und `availability` je Nachricht geschrieben werden. Etwa 5 Zeilen. Ergebnis und Fehlerbehandlung unverändert.
- **Invalidierung:** durch den vorhandenen `geometryKey` (enthält `sourceKey`, Größe, Kurventyp, `showFaces`, `lineStyle.visible`, `baseAutoFill`, Flächenzuweisungen). Zusätzlich: Formwechsel, Truchet aus, `restore()`, Leerlauf > 60 s → Worker beenden.
- **Abbruch:** laufende Suche ist synchron und nicht unterbrechbar. Abbruch = `terminate()` und beim nächsten Versuch **kalt** neu starten (wie heute). Die warme Problemkopie geht dabei verloren; Abbruch bleibt also der Fall ohne Gewinn.
- **Zuordnung:** Antworten gehören zu `owner` und `attempt`-Schlüssel (existiert bereits in `onmessage`); zusätzlich eine laufende Nummer je Nachricht, damit eine späte Antwort eines früheren Versuchs verworfen wird.
- **Fallback:** Fehler, `Worker` fehlt, `file:`-Protokoll → `scheduleFallback()` wie heute; ein toter Worker wird verworfen und beim nächsten Versuch neu erzeugt.
- **Speicher:** Problemzustand lebt im Worker; Obergrenze über das Leeren bei Geometriewechsel und den Leerlauf-Timer. Kein Eintrag in Sitzung/Export.
- **Statusgarantie:** unverändert; derselbe Code und dasselbe Budget, nur länger lebende Caches (`p.ranks`, `p.types`). Hex pg_a0 n = 2 bleibt „Suchlimit“.

## 4 · Erwartete Ersparnis (aus den Messwerten)
| Fall | heute (Worker) | mit dauerhaftem Worker |
|---|---|---|
| Hex pg_a0/pm_a0, n = 2, frei: Seedwechsel | ≈ 7,7 s | ≈ 0 ms (nach erstem Lauf) |
| Hex pmg_a0, n = 2, frei nach pg_a0 | ≈ 1,4 s | ≈ 1,4 s (andere Gruppe, erste Rechnung) |
| Dreieck n = 2…5 Seedwechsel | 40–400 ms | wie synchron: 0,1–0,5 ms bei bekanntem Seed, sonst 6–273 ms |
| Quadrat Problemaufbau (kalt) | ≈ 50 ms | einmal je Geometrie |
Der erste Lauf je Gruppe bleibt teuer; der Gewinn entsteht bei Wiederholung, Seed- und Gruppenwechsel.

## 5 · Abnahme (vorgeschlagen)
Kernmatrizen Hex 2 016, Dreieck 288, Quadrat 2 352: Status, `quarterResult` (ohne `searchMs`), Geometrie je Fall identisch zu Stufe 1; Abbruch während der Suche; Geometrieänderung zwischen zwei Versuchen (keine veralteten Ergebnisse); kein `Worker` (Fallback); Truchet aus 60/60; Zeitmessung kalt/Seedwechsel/Gruppenwechsel im Worker-Betrieb; UI-Block ≤ 200 ms.

## 6 · Dateien
Ändern: `core/truchet.js`, `core/truchet-worker.js` (~5 Zeilen, Freigabe nötig). Neu: Messskript, Bericht. Nicht ändern: Tests, Baselines, Goldens.

## Freigabe
Bitte freigeben: dauerhafter Worker wie in 3, einschließlich der kleinen Änderung an `core/truchet-worker.js`.
