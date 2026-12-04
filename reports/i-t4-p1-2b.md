# I-T4 · P1 Stufe 1 und Dreieck 2b (Claude Code) — Bericht

Commits auf `feature/truchet-quarter` (nichts gepusht, gemergt, rebased): `06bef0f2` Testserver ohne Cache · `2a3ba38f` P1 Stufe 1 · `77f21309` Plan Stufe 2 (Dokument) · `7a87633b` Dreieck 2b. Basis N3: `6770e01e`.
Der Worker-Plan steht separat: [i-t4-p1-worker-plan.md](i-t4-p1-worker-plan.md). **Freigabe dafür steht aus.**

## 0 · Server ohne Cache (für jeden Sichttest)
```
cd /Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree
python3 tools/truchet/serve-nocache.py
```
Port 18775, nur 127.0.0.1, `Cache-Control: no-store`. Nur Testwerkzeug (`tools/truchet/serve-nocache.py`). Einen alten `http.server` auf 18775 vorher beenden.

## 1 · P1 Stufe 1 · Ergebnis-Cache
- `core/truchet.js`: LRU auf der Hauptseite, höchstens 12 Einträge und 8 MB (Einzeleintrag ≤ 4 MB). Schlüssel = Versuchsschlüssel aus `sync()` (Raster, Verbindungen, Ecken, Symmetriemodus, Größenfaktor, freie Knoten, Gruppe, Seed, Größe, Kurventyp, `showFaces`, Linien sichtbar, Auto-Füllung, Flächenzuweisungen, frei) plus Knotenlimit.
- Gespeichert wird nur ein vollständig berechnetes Ergebnis (Ebene oder wörtlicher Fehlerstatus), nie Abbruch, Worker-Ausfall oder `ReferenceError`/`TypeError`. Keine Persistenz, keine neuen Sitzungs- oder Exportfelder, Leeren bei Truchet aus und `restore()`. `core/truchet-worker.js` unverändert.
- **Identität Treffer gegen frisch** (Status, Ebene ohne `searchMs`, Schlüsselreihenfolge normiert): 1 008 Hex-, 144 Dreieck-, 336 Quadrat- und 456 Dreieck-Fälle (alle 16 Gruppen von 2b) = **1 944 Fälle, 0 Abweichungen**, jeweils zweiter Lauf aus dem Cache.
- Status: Hex `pg_a0`, n = 2, frei, Seed 5 (Lage 1, Motiv 43e/97e/98i/99c) bleibt „Suchlimit“, auch als Cache-Treffer (synchron und im Worker). Negativtests (kein Treffer bei Änderung von Linien sichtbar, Flächen sichtbar, Auto-Füllung, Verbindungen): 4/4.
- **Zeit** (Median ms, Worker-Betrieb, Basisgröße 5, frei; „Wiederkehr“ = gleiche Konfiguration nach Wechsel auf eine andere und zurück):
| Form | n | kalt (unverändert) | Wiederkehr ohne → mit Cache | Seed hin/zurück ohne → mit |
|---|---|---|---|---|
| Hex | 2 / 3 / 4 | 44 / 62 / 87 | 45 → 0,3 / 63 → 0,5 / 101 → 0,5 | 44 → 0,3 / 63 → 0,5 / 87 → 0,5 |
| Dreieck | 2 / 3 / 4 / 5 | 89 / 158 / 256 / 399 | 115 → 0,1 / 159 → 0,2 / 259 → 0,3 / 393 → 0,4 | 89 → 0,2 / 160 → 0,2 / 259 → 0,4 / 403 → 0,4 |
| Quadrat 65k | 2 / 4 / 8 | 84 / 89 / 125 | 83 → 0,1 / 86 → 0,2 / 113 → 0,5 | 84 → 0,1 / 90 → 0,2 / 125 → 0,5 |
  Hauptseite blockiert bei Treffer höchstens 0,7 ms, beim Speichern 0,1–1,4 ms für die Strukturkopie. Im synchronen Ersatzpfad (nur ohne Worker) blockiert ein kalter Lauf bis 200 ms (Dreieck n = 5, lückenlos); das ist der bisherige Zustand, nicht neu.
- **Nicht beschleunigt** (Stufe 2): kalter erster Lauf, Seedwechsel auf einen neuen Seed und jeder Lauf nach Abbruch. Der langsame Fall Hex `pg_a0`/`pm_a0`, n = 2, frei kostet kalt ≈ 7,7 s (nicht 76 ms; die 76 ms im Bericht 2a stammen aus einer Matrix-Sitzung mit warmem Problem). Im Worker-Betrieb zahlt jeder neue Seed diese 7,7 s erneut; im synchronen Pfad kostet er 0 ms. Details und Profil: Worker-Plan.

## 2 · Dreieck 2b
**Neu im Dreieck:** p2, pmg (sechs Richtungen), pgg (a0, b30, a60), cmm (a0, b30, a60). Zusammen mit 2a (p1, pmm ×3, p6, p6m) sind es 8 Familien, 17 Gruppen. Anfangsgruppe beim Einschalten bleibt p1 (sonst wäre sie jetzt p2 geworden; in `configure()` angepasst).
- **Platzmodell und Halbwendung:** unverändert (4n² Plätze, erzwungene Halbwendung `flip`). Erzeuger: Halbwendung um ein Zentrum c (Sechstel, ganzzahlig) plus Spiegelachse durch c (pmm, cmm), reine Spiegelachse in ganzzahliger Lage (pmg) oder Gleitachse in ganzzahliger Lage (pgg). Lagen modulo n, Verschiebungen −n…n, Duplikate nur bei den Gleitfamilien verworfen. p1, pmm, p6, p6m laufen wie in 2a.
- **Gleitregel:** Gleitachse = ganzzahlige Verschiebung mit Anteil ≠ 0 entlang der Achse (2v ist damit ein ganzzahliger Gittervektor). Der unabhängige Detektor findet die Gleitachse im SVG und prüft die Farben unter dieser Abbildung.
- **Zeugensuche, Stufen, Status, Anschluss, Seed, Anker:** wie 2a. Anker = Halbwendungszentrum (N3-Regel, Symmetrieelement); p1 weiter Schwerpunkt. Status nur mit Beweis: „erfüllbar“, „geometrisch nicht erfüllbar“ (Komposition), „nicht nachgewiesen“ (Suchlimit).
- **Bedienung:** Gruppen- und Richtungs-Stepper sowie Icons (durchgezogen = Spiegelachse, gestrichelt = Gleitachse) kommen aus der gemeinsamen Hex-Logik und decken die neuen Familien ab (UI-Rundlauf bestanden, einschließlich Sitzungsrundlauf und Größenwechsel). Tooltips zeigen „gewählt → erkannt“ und „Zentrum um … px versetzt“. Für pmg zeigt das Tooltip die reine Spiegelachse zuerst, die Gleitachse quer; für pgg zwei Gleitachsen.

### Kernmatrix (4 Motive × n 1,2 × lückenlos/frei × 3 Seeds, 13 Gruppen = 624 Fälle)
Laufzeit gesamt 12,5 s (mit Cache, ein Browser).
| Gruppe | Fälle | erfüllbar (exakt) | geometrisch nicht erfüllbar | Suchlimit |
|---|---|---|---|---|
| p2 | 48 | 30 (Stufe 3) | 18 | 0 |
| pgg (3 Richtungen) | 144 | 18 (Stufe 3) | 126 | 0 |
| cmm (3) | 144 | 0 | 144 | 0 |
| pmg (6) | 288 | 3 (Stufe 3) | 285 | 0 |
| **Summe** | **624** | **51** | **573** | **0** |
- Alle 51 Zeugen: erkannt = gewählt (p2 30, pgg_a0/b30/a60 je 6, pmg_a120 3), Stufe 3 (verschobenes Zentrum, exakt). Je Motiv: Drehling 6, frei 6, schräg 12, asymmetrisch 27.
- Die vier Kernmotive erreichen cmm nicht; das ist ein Befund der Motive, kein Suchlimit. Deshalb zusätzlich Zeugenserie (unten).
- **Unabhängiger Detektor** (Dreieck-SVG, exportierte Pfade und Polygone): 51/51 Zeugen bestanden (erkannte Gruppe des Gesamtbilds = gewählt, Anker-Halbwendung vorhanden, Farbprobe unter Halbwendung und Spiegel-/Gleitachse ohne Fehler). Die Ebene allein ist in 50/51 ebenfalls diese Gruppe; ein Fall (schräg, n = 2, lückenlos, Seed 17, p2) zeigt für die Ebene allein pgg_a60, das Gesamtbild bleibt p2 wie gemeldet.

### Zeugenserie (je Gruppe ein Zufallsmotiv, das sie exakt erreicht; Standardraster mit sechs Knoten)
16 Gruppen × n 1, 2 × lückenlos/frei × 3 Seeds = **192 Fälle**, alle erfüllbar; Detektor **192/192** bestanden. Erkannt = gewählt in 126, höhere Obergruppe in 66 (cmm_b30 24, cmm_a0 18, cmm_a60 12, p6m 6, pmm_a60 6); Stufen 3 und 4. Die Motive stehen in `tools/truchet/fixtures/i-t4-triangle-2b-zeugen.json` und werden von der Sichttest-Seite geladen.
- Das Kontrollmotiv (Dreieck + Mittendreieck, wie 2a): 156 Fälle (13 Gruppen, n 1–3), Detektor 156/156; die App erkennt jeweils die Obergruppe p6m (Stufe 4), wie bei 2a.

### Zentrierung der neuen Gruppen (N3-Anker)
Exakter SVG-Test statt Pixelprobe: Linien der Ergebnisebene, Halbwendung um die Canvasmitte (Modellpunkt = Mitte − Vektor), Abtastung alle 0,5 px im Radius 90 px, Toleranz 0,35 px. 144 Fälle (16 Gruppen × 3 Motive × 3 Basisgrößen 4/5/8); 135 mit genug Abtastpunkten: **135/135 mit Trefferquote ≥ 0,995**, davon 120 mit Vektor ≠ 0; Kontrollversätze (10/17/13 px) liegen jeweils deutlich darunter (135/135 unterscheidend). Nicht gemessen: ob Spiegel- oder Gleitachsen durch die Mitte laufen; zentriert wird auf das Halbwendungszentrum.
Die einfache Drehprobe am Pixelbild war bei diesen dünnen Zufallsmotiven nicht aussagekräftig (134/144 innerhalb ±1 px, die übrigen 10 mit schwachem Kontrast) und ist durch den SVG-Test ersetzt.

## 3 · Abnahme
| Prüfung | Ergebnis |
|---|---|
| Dreieck 2a, 288 Fälle (Status, Seed-Belegung, erkannte Gruppe, Stufe, Farbe, Geometrie, Vektor eingeschlossen) gegen N3 | **288/288 identisch** |
| Hex, 2 016 Fälle gegen N3 | alle Felder identisch außer dem Tooltip: in 1 122 Zeilen ist die Zeile „Ansicht zentriert …“ (N3) enthalten, die die Läufe vor dem N3-Tooltip noch nicht hatten (36 davon mit zusätzlicher Zeile „Exakt versetzt“ danach); sonst nichts |
| Quadrat: I-T3-Matrix 2 016 + Drehling 336 = 2 352 | **2 352/2 352 identisch** |
| Truchet aus, 60 Szenen (PNG und SVG) gegen `114a100a` | **60/60** (mein Korpus) |
| Tests `node --test tools/truchet/*.test.cjs` | 25 grün, 5 rot (Nr. 8, 20, 21, 26, 27), keine neue Rotmeldung |
| `git diff --check` | sauber |
Einzeln: Nr. 8, 21, 26, 27 mit exakt demselben Text wie nach N3 (8, 21, 26 = (a) historisch plus (b) der N3-Hunks; 27 = (b) SVG-Gruppen-Hunk in `core/export.js`). Nr. 20 (Pfadliste): zusätzlich die neuen Dateien dieser Stufe (`tools/truchet/serve-nocache.py`, `i-t4-p1-*.mjs`, `fixtures/i-t4-triangle-2b-zeugen.json`, neue Berichte) = (b), freigegebene Zusätze. Kein (c). Keine Änderung an Tests, Baselines, Goldens. Guard gegen `114a100a`: `core/export.js`, `core/tiling.js`, `core/truchet.js`, `sketch.js` (freigegeben) und `core/truchet-worker.js` (freigegebener Altbestand, in dieser Stufe unverändert).

## 4 · Sichttest
**Vorab:** Server wie in Abschnitt 0 starten. Bei sichtbaren Altfehlern Seite hart neu laden.

### A · Ladezeit (P1 Stufe 1)
URL Hex: `http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c`
| # | Schritte | Erwartung | Fehlerbild |
|---|---|---|---|
| A1 | Truchet einschalten, Gruppe **pg**, Richtung **a0**, Größe **2**, Anschluss **frei**, Seed **5** | „nicht nachgewiesen“ (Suchlimit) nach etwa 8 s; Seite bleibt bedienbar, „Abbrechen“ sichtbar | App blockiert; falscher Status |
| A2 | Gruppe auf **p1**, dann zurück auf **pg a0** (Seed 5, Größe 2, frei) | sofort wieder „nicht nachgewiesen“, ohne Wartezeit | erneut ≈ 8 s |
| A3 | Seed auf 6, dann zurück auf 5 | Seed 6: erneut Wartezeit (bekannt, Stufe 2). Zurück auf 5: sofort | Seed 5 wartet wieder |
| A4 | Dreieck (Standardraster), Motiv beliebig mit Linien, Truchet an, p1, Größe 4, frei; Seed 5 → 17 → 5 | Zurück auf Seed 5 ohne Wartezeit, identisches Bild wie am Anfang | anderes Bild oder Wartezeit |
| A5 | Linien, Farben oder Größe ändern, dann zurück | neues Ergebnis, kein Bild vom früheren Zustand | altes Bild trotz geänderter Eingabe |

### B · Dreieck 2b (Seite mit Knöpfen)
Öffnen: `http://127.0.0.1:18775/tools/truchet/i-t4-dreieck-sichttest-2b.html`. Jeder Knopf öffnet die App in einem neuen Tab, lädt das Motiv (Standard-Dreieck, Basisgröße 5), schaltet Truchet ein und stellt Gruppe, Größe, Anschluss und Seed 5 ein. Beim Start erscheint der Hinweis zum Link-Raster; er gehört nicht zum Test.
Für alle Knöpfe gilt: Tooltip (Gruppenfeld) zeigt „X → X“ (gewählt gleich erkannt) und „Ansicht zentriert auf das Symmetrieelement“; der Status zeigt **Erfüllbar**; Halbwendung (180°) um die **Bildmitte** (Mitte der Leinwand) bildet das Linienbild auf sich ab; die Seite bleibt bedienbar.
| Knopf | Einstellung | Sollbild (Linienbild der Ergebnisebene) | Tooltip-Achsen | Fehlerbild |
|---|---|---|---|---|
| p2 | n = 1, lückenlos | nur Halbwendung, keine Spiegel- und Gleitachse | – | Spiegelsymmetrie sichtbar; Mitte kein Drehzentrum |
| pmm_a0 / b30 / a60 | n = 2 / 2 / 1 | zwei zueinander senkrechte **Spiegelachsen** durch ein Drehzentrum | zwei Spiegelachsen, Winkel wie im Tooltip | Achsen nicht senkrecht; Bild nicht spiegelbar |
| pmg_a0 / b30 / a60 / b90 / a120 / b150 | n = 2 (b90: 2) | **eine** Spiegelachse in der angegebenen Richtung, quer dazu eine **Gleitachse** | Spiegelachse zuerst, Gleitachse quer | zweite Spiegelachse (dann wäre es pmm) oder keine |
| pgg_a0 / b30 / a60 | n = 2 | **keine** Spiegelachse; zwei senkrechte **Gleitachsen** (gestrichelt im Icon) | zwei Gleitachsen | echte Spiegelachse sichtbar |
| cmm_a0 / b30 / a60 | n = 1 | zwei Spiegelachsen, die Drehzentren liegen **nicht** alle auf den Achsen (zentriertes Rechteckgitter) | zwei Spiegelachsen | Drehzentren nur auf den Achsen (dann pmm) |
| Richtungs-Stepper | bei pmm, pmg, pgg, cmm | Richtungswechsel ändert die Achsen im Tooltip und im Icon; nicht erfüllbare Richtungen sind ausgegraut und erklärt | – | Richtung ohne Wirkung |
| Gruppen-Stepper | p1 → p2 → pmm → pmg → pgg → cmm → p6 → p6m | Reihenfolge wie angegeben, p1 beim Einschalten | – | p2 als Anfangsgruppe |
**Erkannt ≠ gewählt:** Je nach Motiv zeigt die App eine Obergruppe (zum Beispiel cmm_b30 statt pmm_a0). Das ist beabsichtigt („gewählt → erkannt“); gemeldet wird die tatsächliche Gruppe. Das Kontrollmotiv (Dreieck plus Mittendreieck) zeigt für alle neuen Gruppen die Obergruppe p6m.
**Ausgeschlossene Gruppen** (Beispiel: Dreieck, Drehling, p2 lückenlos) zeigen „geometrisch nicht erfüllbar“ mit Grund, nicht „nicht nachgewiesen“.

## 5 · Offene Einschränkungen
- **Stufe 2 (dauerhafter Worker) nicht umgesetzt**: neue Seeds im Hex-Suchlimit-Fall und jeder erste Lauf bleiben langsam. Freigabe liegt aus.
- „Nachweis auf einer Periode“ ist als Messung entschieden (Nachweis ≈ 89 % der Zeit, bereits modulo der kürzesten Periode, Aufwand liegt in der BigInt-Arithmetik); kein Eingriff.
- 2b: Die vier Kernmotive erreichen cmm nicht exakt; exakte cmm-Fälle belegt nur die Zeugenserie (Zufallsmotive) und das Kontrollmotiv als Obergruppe.
- Zentriert wird auf das Halbwendungszentrum (Symmetrieelement) und exakt per SVG belegt; Achsenlagen relativ zur Mitte sind nicht gemessen.
- Altes Tooltip-Fragment „Anker: Zentrum der Ausgangsmasche“ steht weiter neben der N3-Zeile „Ansicht zentriert …“ und kann verwirren (Text aus 2a, unverändert).
- N3-Altlasten: Hex-Zeuge mit Anker ≠ [0,0] nur künstlich belegt; Haarlinienprobe nachgebaut; Truchet-aus-Korpus ist mein eigener; Zeilenvergleiche liegen im Scratchpad, nicht im Repo.
- Ein bekannter Hinweis beim Start der Sichttest-Seite (Link-Raster) gehört zur Testumgebung (Parameter `v=2` ohne Raster) und tritt auch bei 2a auf.
