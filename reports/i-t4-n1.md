# I-T4a · Abnahme N1 – feste Hex-Kachelgröße

**Bereit für Philipps Sichttest.** Bei Basisgröße 5 bleibt die Kante des Hex-Sechstels **69,28 px**, wenn die Masche wächst. Bei n = 4 liegen 96 Plätze auf einer Periode von 480 px. Vor N1 waren es 17,32 px Kantenlänge bei 120 px Periode. Die Korrektur liegt in `core/truchet.js`. Der bestehende Renderer trägt Linien und Füllpolygone der größeren Ergebnisebene. [Vorher-Messung](i-t4-n1-diagnose.md)

## Sichttest für Philipp

1. Falls der lokale Server noch nicht läuft, im Terminal starten:

   ```sh
   python3 -m http.server 18775 --bind 127.0.0.1 --directory "/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree"
   ```

2. [Hex-Lage 1](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c) öffnen und Truchet neben Morph einschalten. **p1, lückenlos, Seed 5**, Basisgröße 5. Die Größe **1 → 2 → 3 → 4 → 6 → 8** durchgehen. Die feinen Linien im Sechstel bleiben im selben Maßstab wie die Basis. Bei diesem Motiv kommt bei n = 8 die Meldung zum **Geometriebudget**. Ein geschrumpftes Bild oder eine weiter sichtbare frühere Ergebnisebene wäre ein Fehler.
3. [Hex-Lage 2](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=2&lage=2&group=6%2A&lines=65a,75l,77c) mit derselben Auswahl und Größenreihe prüfen. Hier gibt es bis **n = 8** ein Bild. Knoten einblenden und einen Basis-Gitterpunkt beobachten. Lage und Ordnung der Basis müssen stehenbleiben. Bei p1 und lückenlosem Anschluss kann dieselbe Figur durch zusätzliche Symmetrie bei mehreren Größen gleich aussehen. Für einen deutlicheren Unterschied **frei**, Seed **17** wählen.
4. Über den [Einstieg mit Farbmotiven](http://127.0.0.1:18775/tools/truchet/i-t4-sichttest.html) **Drehling öffnen**. Auf **p1, frei, Seed 17** stellen. In Lage 1 ist damit ebenfalls die gesamte Reihe bis n = 8 sichtbar. Rot und Blau sowie die Größe der Teilfiguren müssen erhalten bleiben. Die räumliche Verteilung darf wechseln. Zum direkten Vergleich bei identischer Kamera: [Größe 1](../tools/truchet/nachweise/i-t4a/n1/drehling-n1.png) · [Größe 4](../tools/truchet/nachweise/i-t4a/n1/drehling-n4.png).
5. Zurück zum Lage-1-Referenzmotiv. **pm**, zweite Achse (`pm_b30`), **frei**, Seed **5**, n = **2** wählen. Die Leiste meldet „Nicht nachgewiesen“. Seed auf **31** setzen, zu n = **1** zurückkehren und auf **p1** schalten. Der neue Seed muss übernommen werden und das Bild zurückkehren. Beim Drehling ergibt **p6m, lückenlos, n = 1** den anderen Status „Geometrisch nicht erfüllbar“.
6. In **p1, frei, Seed 17** auf einer Referenz die Größe **1 → 2 → 1** umstellen. Das erste Bild muss wiederkehren. Gruppe, Orientierung, Anschluss und Seed müssen bei reiner Größenänderung erhalten bleiben. Einen Fehler bitte mit Motiv, Lage, Gruppe/Achse, Seed, Größe und Screenshot melden.

## Geometrie und Messdaten

Chrome 158.0.8127.37, 1200 × 940 CSS-Pixel, DPR 1, Basisgröße 5. Die Seitenlänge ist der Abstand zweier Ecken des Basis-Sechstels, die Periode der Abstand zweier benachbarter Zentren der Ergebnismasche. Eine zusätzliche Unterperiode im sichtbaren Muster ist möglich.

| n | Plätze je Masche | Kachelkante | Kachelfläche | Ausgabeperiode |
|---:|---:|---:|---:|---:|
| 1 | 6 | 69,28 px | 2 078,46 px² | 120 px |
| 2 | 24 | 69,28 px | 2 078,46 px² | 240 px |
| 3 | 54 | 69,28 px | 2 078,46 px² | 360 px |
| 4 | 96 | 69,28 px | 2 078,46 px² | 480 px |
| 6 | 216 | 69,28 px | 2 078,46 px² | 720 px |
| 8 | 384 | 69,28 px | 2 078,46 px² | 960 px |

**Vorher/Nachher.** Vor dem Fix scheiterte der neue Test in beiden Hex-Lagen an n = 2 mit 34,641 statt 69,282 px. Das Quadrat bestand. Jetzt bestehen beide Hex-Lagen, die Quadratkontrolle, ein Beispiel mit teilweise überlappenden rationalen Randstrecken und der Vergleich der schnellen Randprüfung mit dem vollständigen periodischen Linienbild. [Roter Vorlauf](../tools/truchet/nachweise/i-t4a/n1/red.txt) · [Grüner Testlauf](../tools/truchet/nachweise/i-t4a/n1/node-tests.txt)

**Hex-Matrix.** Vier Motive × sechs Größen × neun Gruppen-/Achsenwahlen × zwei Anschlussarten × drei Seeds (5, 17, 31) = **1 296 abgeschlossene Fälle**. Die engere Reihe mit nur der ersten pm-Achse umfasst 576 dieser Fälle. Für jeden Zeugen wurden die Koordinaten und Farben aller platzierten Füllpolygone mit dem festen Basis-Koordinatensystem verglichen. Größte gemessene Punktabweichung: 1,8 × 10⁻¹³ px. Die Linien des Zeichenwegs entsprachen nach periodischer Faltung in allen Fällen den erwarteten Linien. Alle **423 lückenlosen Zeugen** bestanden die periodische Nahtprüfung. Für alle **755 Zeugen** wurden die Erzeuger an den periodischen Linien/Farbgrenzen geprüft und eine zulässige Mindest- oder Obergruppe erkannt. Das ist der Hex-Nachweis aus Stufe 1a. Die Zeilen für n = 1 stimmen in Status und erkannter Variante mit der früheren Abnahme überein. [Alle Einzelmessungen](../tools/truchet/nachweise/i-t4a/n1/hex-matrix.jsonl)

| Motiv | Fälle | Bild | Geometrisch ausgeschlossen | Suchlimit | Geometriebudget |
|---|---:|---:|---:|---:|---:|
| Lage 1, Ordnung 4 | 324 | 230 | 0 | 40 | 54 |
| Lage 2, Ordnung 2 | 324 | 273 | 0 | 51 | 0 |
| Hex-Drehling | 324 | 180 | 144 | 0 | 0 |
| Hex-frei | 324 | 72 | 252 | 0 | 0 |
| **Gesamt** | **1 296** | **755** | **396** | **91** | **54** |

**A1 · Suchlimit.** In der Matrix erreichten 91 Auswahlen die begrenzte Suche. Der direkte Bedienversuch mit Lage 1, n = 2, pm_b30, frei und Seed 5 lieferte die Meldung „Nicht nachgewiesen“; nur die Basis blieb sichtbar. Die Bediensequenz vom Größenereignis bis zum Redraw dauerte 219 ms. Das Seed-Feld nahm anschließend 31 an. Größenfeld und Gruppenpfeil führten wieder zu einem gültigen p1-Bild. Die Suche läuft synchron. Länger dauernde erfolgreiche Bilder brauchten in diesem Lauf einschließlich Redraw bis zu 2,93 s. Das Geometriebudget hat einen eigenen Hinweis; nur der abgeschlossene Ausschluss meldet „Geometrisch nicht erfüllbar“. [Bedienprotokoll](../tools/truchet/nachweise/i-t4a/n1/session.json)

**A2 · Echte SVG-Pfade.** Für beide Referenzen, p1, lückenlos, Seed 5 wurden bei n = 1, 2, 3 und 4 die exportierten Pfadvielfachheiten der sichtbaren Basis abgezogen. Alle vollständig sichtbaren Truchet-Strecken mit beiden Enden mindestens 4 px vom Bildrand entfernt wurden mit der geometrisch gekachelten Ergebnisebene verglichen. Lage 1 ergab je Größe **2 169**, Lage 2 **1 343** verschiedene Strecken. In jedem der acht Exporte: **0 zusätzliche Pfadkopien, 0 fehlende, 0 unerwartete Strecken**. Zusätzlich prüft die Matrix den vollständigen Periodenrand unabhängig vom Bildausschnitt. [SVG-Messwerte](../tools/truchet/nachweise/i-t4a/n1/svg-a2.jsonl)

**A3 · Sitzung ohne Migration.** Eine echte Sitzung aus `9fbbfb5f` (Hex-Größe 2, p1, frei, Seed 17) wurde in N1 geöffnet. Sie ergibt jetzt das Bild mit größerer Periode. Eine frisch gespeicherte N1-Sitzung stellt dasselbe SVG bytegleich wieder her. Auch die Größenfolge 1 → 2 → 1 stellt das erste SVG bytegleich wieder her. Der Truchet-Block und die Feldnamen der gespeicherten Ebene wurden mit der Alt-Sitzung verglichen. Sitzungsschema und Exportformat bleiben auf Version 2. Die zuständigen Bestandsdateien sind bytegleich. [Bild-Hashes und Sitzungsfelder](../tools/truchet/nachweise/i-t4a/n1/session.json)

## Umsetzung und Bestandsschutz

Die produktiven Änderungen liegen in [core/truchet.js](../core/truchet.js). `hexProblem` bestimmt für jeden Platz den zugehörigen unskalierten Sektor der periodisch wiederholten Basis. `hexWrite` vergrößert ausschließlich die Ergebnismasche (Ebenenfaktor = Basisfaktor/n). Es setzt Strecken und Füllpolygone im selben physischen Koordinatensystem. Die eigene reguläre Gitterordnung der Ebene endet bei 12 bzw. 9 in Lage 2. Weitere Schnittpunkte bekommen freie Ebenenknoten. Die Basis bleibt für den Compiler eine Eingabe.

`hexSeamLines` vereinigt auch teilweise deckungsgleiche Linienintervalle beider Seiten einer periodischen Naht mit rationalen Koordinaten. Die Regel-C-Prüfung arbeitet vor diesem Zeichenschritt auf den beiden ursprünglichen Kacheln. Die Gruppensuche vergleicht Innenbilder und gemeinsame sichtbare Randintervalle. Eine kleinere Periode darf der Detektor erst nach dem Nachweis beider Translationen verwenden. Die gewählte Ausgabeperiode bleibt erhalten.

| Bestandsprüfung | Ergebnis |
|---|---|
| I-T3-Quadrat und Quadrat-Drehling | 2 016/2 016 und 336/336 fallweise identische Detektorergebnisse, einschließlich Gesamtbild, Ebenenbeitrag und Farben. Vorrechnung 280/280. |
| Truchet aus gegen 114a100a | 60/60 PNG-Dateien bytegleich (30 Szenen je DPR 1 und 2, 1200 × 900); SVG bytegleich, 48 552 Bytes, SHA-256 `f7721162d4b197e82bb05c66a33db6c66808d4098026e59a9751f1983ae901fc`. |
| Haarlinien bei ausgeschalteten Linien | 0/127 abweichende Zeilen, maximale Kanalabweichung 0. |
| I-T4-Schutz, Compiler, Quadrat-, Rotations-, Sitzungs- und N1-Tests | 23/23, davon fünf neue N1-Tests. |
| Bestandsdateien einschließlich Pins, Baselines, Goldens, bestehender Tests und Renderer | Alle 1 246 bei `9fbbfb5f` versionierten Dateien außer `core/truchet.js` vor und nach N1 einzeln SHA-256-gleich. SHA-256 beider identisch sortierter Manifeste: `503492d413822a326daf292fcd1019897fdf2033c2c56c2e4cb8bcf3abbaf1da`. |

[PNG-, SVG- und Haarliniennachweis](../tools/truchet/nachweise/i-t4a/n1/bestandskontrollen.json) · [SHA-256 je Bestandsdatei](../tools/truchet/nachweise/i-t4a/n1/bestand.sha256)

### Bekannte rote Originalprüfungen

| Original | Ergebnis | Beleg |
|---|---|---|
| I-T1, `protection.test.cjs` | 0/2. Die historische Pfadliste und der Bytevergleich für `core/tiling.js` gegenüber b3651870 schlagen an. | [Originalausgabe](../tools/truchet/nachweise/i-t4a/n1/i-t1-schutz.txt) |
| I-T2, `quarter-protection.test.cjs` | 1/2. Der Test erwartet den Hash des früheren Quadrat-Hooks. Der übrige Schutz besteht. Der aktuelle Hook ist exakt der aus 9fbbfb5f. | [Originalausgabe](../tools/truchet/nachweise/i-t4a/n1/i-t2-schutz.txt) |
| Historischer Hex-Browsertest | Zeile 79, `assert.ok(r.clean&&r.basis)`, im ersten großen Bild (Lage 1, p1, frei, Seed 5, n = 6). Der SVG-Export ist frei von Leisten-Markup. Das historische Größenkriterium in Zeile 76 verlangt für beide Ebenen denselben Faktor. Tatsächlich 5/6 für die Ergebnisebene und 5 für die Basis. | [Originalausgabe](../tools/truchet/nachweise/i-t4a/n1/hex-original.txt) |

**Zusatzlauf.** In einer temporären Kopie wurde ausschließlich der historische Größenvergleich `layer.shapeSizeFactor===shapeSizeFactor` durch `layer.shapeSizeFactor===shapeSizeFactor/s.hexSize` ersetzt. Der Originaltest wurde separat ausgeführt. Alle übrigen Assertions der Kopie liefen bis zum Ende: 231 reguläre und Lastfälle, acht weitere Checks, darunter die Quellflächen und Kurvenmeldungen. Die vollständige Zählung der kleinsten Masche ist für alle vier Motive bytegleich zum archivierten Ergebnis. Der eigenständige neue physische Größentest prüft darüber hinaus Linien, Polygone, Verankerung und Perioden. [Zusatzlauf](../tools/truchet/nachweise/i-t4a/n1/bestandskontrollen.json)

### Guard-Ausgaben

```text
guard: changes against 114a100a: FAIL
  changed:   core/tiling.js
  changed:   core/truchet.js
```

```text
guard: changes against b3651870: FAIL
  changed:   core/session-apply.js
  changed:   core/session.js
  changed:   core/tiling.js
  changed:   core/truchet.js
```

`git diff --exit-code 9fbbfb5f -- core/tiling.js` ergibt Exit 0. Die lokale Git-Prüfung wurde nach leerer Ausgabe von `git log --all -- reports/i-t4-git-pruefung.md` umbenannt. Sie bleibt unversioniert.

### Dateiumfang gegen 9fbbfb5f

```text
$ git diff --stat 9fbbfb5f
 core/truchet.js                                    |  173 ++-
 reports/i-t4-n1-diagnose.md                        |  943 ++++++++++++++
 reports/i-t4-n1.md                                 |  118 ++
 tools/truchet/i-t4-n1-matrix.mjs                   |   95 ++
 tools/truchet/i-t4-n1-session.mjs                  |   67 +
 tools/truchet/i-t4-n1-size.test.cjs                |   92 ++
 tools/truchet/i-t4-n1-svg.mjs                      |   63 +
 tools/truchet/nachweise/i-t4a/n1/bestand.sha256    | 1246 +++++++++++++++++++
 .../nachweise/i-t4a/n1/bestandskontrollen.json     |  416 +++++++
 tools/truchet/nachweise/i-t4a/n1/drehling-n1.png   |  Bin 0 -> 252295 bytes
 tools/truchet/nachweise/i-t4a/n1/drehling-n4.png   |  Bin 0 -> 248057 bytes
 tools/truchet/nachweise/i-t4a/n1/hex-matrix.jsonl  | 1296 ++++++++++++++++++++
 tools/truchet/nachweise/i-t4a/n1/hex-original.txt  |   18 +
 tools/truchet/nachweise/i-t4a/n1/i-t1-schutz.txt   |  363 ++++++
 tools/truchet/nachweise/i-t4a/n1/i-t2-schutz.txt   |   42 +
 tools/truchet/nachweise/i-t4a/n1/node-tests.txt    |  148 +++
 tools/truchet/nachweise/i-t4a/n1/red.txt           |   60 +
 tools/truchet/nachweise/i-t4a/n1/session.json      |    1 +
 tools/truchet/nachweise/i-t4a/n1/svg-a2.jsonl      |    2 +
 19 files changed, 5116 insertions(+), 27 deletions(-)
```
