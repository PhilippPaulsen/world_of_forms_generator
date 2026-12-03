# I-T4 · Hexagon, Zentrierung und vollständiger Katalog

Prüfbasis ist `71fe3e38` auf `feature/truchet-quarter`. Die beiden Stepper bieten 14 Hex-Typen und 42 Richtungsvarianten. Der Seed wählt innerhalb der festgestellten Stufe. Die Reihenfolge ist zentriert exakt, zentriert mit Obergruppe, versetzt exakt und versetzt mit Obergruppe. Eine offene Prioritätsstufe liefert „nicht nachgewiesen“. Für einen bereits bestätigten zentrierten Obergruppenzeugen ist die zusätzliche Suche nach einem versetzten exakten Beispiel informativ.

## Sichttest für Philipp

1. Im Ordner `truchet-quarter-worktree` mit `python3 -m http.server 18775 --bind 127.0.0.1` starten. [Lage 1](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c) oder [Lage 2](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=2&lage=2&group=6%2A&lines=65a,75l,77c) öffnen. Basisgröße 5 wählen und Truchet einschalten.
2. **p3**, anschließend **p6m**, lückenlos, Seed 5 wählen. Größe 1 → 2 → 3 → 4 durchgehen. Die Drittel- bzw. Sechsteldrehung muss das farbige Bild um die Canvas-Mitte auf sich abbilden. Bei Basisgröße 5 bleibt die Sechstelkante 69,28 px lang. Ein wanderndes Zentrum bei einem als zentriert ausgewiesenen Bild ist ein Fehler.
3. **pm**, lückenlos, Seed 5 wählen. Alle sechs Richtungen durchschalten. Die durchgezogene Achse läuft bei einem zentrierten Zeugen durch die Mitte. Dasselbe bei **cm** prüfen. Bei **pg** ist die Achse gestrichelt. Die Linien und Farben müssen nach Spiegelung und passender Parallelverschiebung zur Deckung kommen. Eine angezeigte Obergruppe ist zulässig.
4. **pmg**, erste Richtung `a0`, Größe 2, **frei**, Seed 5 einstellen. Erwartet wird die zentrierte Obergruppe **pmm**. Der Tooltip nennt die Spiegelachse bei 60°, die Gleitachse bei 150° und den zusätzlich möglichen exakten Zeugen bei 60 px Versatz. Beim Richtungswechsel und Zurückschalten muss derselbe Fall zurückkehren. [Browserbild](../tools/truchet/nachweise/i-t4a/phase1/pmg-browser.png)
5. **p3m1** und **p31m** bei Größe 1 und 2 prüfen, Tripel A und B vergleichen. Die Achsen eines Tripels liegen 60° auseinander, die beiden Tripel sind 30° gegeneinander gedreht. Die Leiste nennt die tatsächlich erkannte Gruppe. Beim Suchlimit bleibt nur die Basis sichtbar. Nach Gruppen- oder Größenwechsel muss die Leiste wieder reagieren.
6. Über den [Einstieg mit Farbmotiven](http://127.0.0.1:18775/tools/truchet/i-t4-sichttest.html) Drehling und freies Hex-Motiv öffnen. Rot und Blau müssen bei einer behaupteten Symmetrie jeweils auf dieselbe Farbe fallen. Bei einer Abweichung bitte Motiv, Lage, Gruppe, Richtung, Größe, Anschluss, Seed und Screenshot angeben.

## Verankerung je Typ

| Typ | Element an der Canvas-Mitte im Hexagon | Dreieck bei späterer Umsetzung |
|---|---|---|
| p1 | Keine Bindung | Freie Mindestwahl, Up/Down erzwingt zusätzlich eine Halbwendung |
| p2 | Zweizentrum | Zweizentrum, Verträglichkeit mit Up/Down prüfen |
| pm | Reine Spiegelachse | Kein eigener Typ |
| pg | Achse der Gleitspiegelung | Kein eigener Typ |
| cm | Spiegelachse des zentriert-rechteckigen Gitters | Kein eigener Typ |
| pmm | Schnitt der beiden senkrechten Spiegel, Zweizentrum | Gleiches Element |
| pmg | Zweizentrum. In exaktem pmg liegt es außerhalb der reinen Spiegelachse | Gleiches Element |
| pgg | Zweizentrum der beiden Gleitfamilien | Gleiches Element |
| cmm | Zweizentrum am Spiegelschnitt. Weitere Zweizentren können zwischen den Spiegeln liegen | Gleiche Vorzugsklasse |
| p3 | Dreizentrum | Mit erzwungener Halbwendung ergibt sich mindestens p6 |
| p3m1 | Dreizentrum auf dem Spiegeltripel. Alle Dreizentren liegen auf Spiegeln | Kein eigener Typ |
| p31m | Dreizentrum auf dem Spiegeltripel. Die andere Klasse abseits der Spiegel unterscheidet den Typ von p3m1 | Kein eigener Typ |
| p6 | Sechszentrum | Sechszentrum |
| p6m | Sechszentrum im Schnitt beider Spiegeltripel | Gleiches Element |

Bei den Einzelrichtungen gibt es sechs Achsen in 30°-Schritten. Bei pmm, pgg und cmm gibt es drei senkrechte Paare, bei pmg sechs Wahlen der reinen Spiegelachse. Ohne passenden zentrierten Zeugen werden gitterverträgliche Versätze in derselben Geometrie geprüft. Ganze Maschenperioden sind als Gleitkomponente erlaubt. Modulo dem Translationsgitter kann ein solcher Gleitvektor die Nullklasse vertreten.

## Hex-Messdaten

Vier App-Motive × 42 Varianten × zwei Größen × zwei Anschlussarten × drei Seeds ergeben 2.016 Kernfälle. Dazu kommen 168 Stichproben bei n = 3 und 4, beide Lagen, lückenlos, Seed 5. Die rechte Spalte enthält die tatsächlich vorhandenen Vergleichspositionen von N1 bei n = 1 und 2, in der Reihenfolge Zeugen / abgeschlossene Ausschlüsse / Suchlimit. N1 hat die Notwendigkeit eines Versatzes nicht geprüft. Die 33 neuen Varianten haben keinen historischen Messwert.

| Typ | Fälle | 1 | 2 | 3 | 4 | Zusätzlich exakt versetzt | Ausschluss | Suchlimit | N1 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| p1 | 48 | 36 | 12 | 0 | 0 | 0 | 0 | 0 | 48 / 0 / 0 |
| p2 | 48 | 12 | 24 | 0 | 0 | 0 | 12 | 0 | – |
| pm | 288 | 0 | 144 | 0 | 0 | 0 | 108 | 36 | 174 / 96 / 18 |
| pg | 288 | 0 | 144 | 0 | 0 | 0 | 108 | 36 | – |
| cm | 288 | 72 | 108 | 0 | 0 | 0 | 108 | 0 | – |
| pmm | 144 | 18 | 54 | 0 | 0 | 0 | 72 | 0 | – |
| pmg | 288 | 0 | 144 | 0 | 0 | 36 | 144 | 0 | – |
| pgg | 144 | 12 | 54 | 0 | 0 | 0 | 72 | 6 | – |
| cmm | 144 | 36 | 36 | 0 | 0 | 0 | 72 | 0 | – |
| p3 | 48 | 24 | 12 | 0 | 0 | 0 | 12 | 0 | 36 / 12 / 0 |
| p3m1 | 96 | 36 | 24 | 0 | 0 | 0 | 36 | 0 | – |
| p31m | 96 | 6 | 54 | 0 | 0 | 0 | 36 | 0 | – |
| p6 | 48 | 24 | 12 | 0 | 0 | 0 | 12 | 0 | – |
| p6m | 48 | 24 | 0 | 0 | 0 | 0 | 24 | 0 | 24 / 24 / 0 |
**Gesamt:** 300 zentrierte exakte Zeugen, 822 zentrierte Obergruppenzeugen, 816 abgeschlossene Ausschlüsse, 78 Suchlimits. Kein Kernfall benötigte den Versatz für die Mindestsymmetrie. Bei 36 pmg-Fällen wurde ein zusätzlicher exakter Zeuge mit Versatz gefunden. Die beiden Höherstufenproben n = 3 und 4 ergaben 8 exakte und 160 Obergruppenzeugen. Das Geometriebudget wurde in diesen Reihen nie erreicht.

Für pmg_a0, n = 2, frei ergab die gesonderte Auszählung in beiden Referenzlagen je 477 verschiedene zentrierte Belegungen. Davon hatten 462 auf dem Platzgitter cmm, sechs pmm und neun p6m. Die SVG-Farbprobe für die Halbwendung um die Canvas-Mitte hatte in Lage 1 beim zentrierten pmm 0/5.879 Widersprüche, beim versetzten pmg 1.082/5.780. Das nächste Zweizentrum des zweiten Bildes lag bei Δx = 51,96 und Δy = 30 px. [Farbproben beider Lagen](../tools/truchet/nachweise/i-t4a/phase1/pmg-farbproben.jsonl) · [Zentriert](../tools/truchet/nachweise/i-t4a/phase1/pmg-mitte.png) · [Versetzt](../tools/truchet/nachweise/i-t4a/phase1/pmg-versetzt.png)

**Farbmotiv und Zeichenreihenfolge.** Beim freien Hex-Motiv kann eine Ebenenfläche die lange Basisverbindung 158–224 im Canvas verdecken. SVG schreibt die Basislinie über der Füllung. Der frühere Prüfer erkannte deshalb in einzelnen Exporten eine Spiegelung, deren Gegenlinie fehlte. Die Prüfung in `core/truchet.js` berücksichtigt jetzt beide Zeichenreihenfolgen. Der Renderer blieb auf N1-Stand. Die Bilder können sich an einer Überdeckung zwischen den beiden Medien weiterhin unterscheiden.

## Quadrat

| Matrix | Zeugen vorher → jetzt | Abgeschlossene Ausschlüsse vorher → jetzt | Nicht nachgewiesen vorher → jetzt |
|---|---:|---:|---:|
| I-T3, 2.016 Fälle | 1.516 → 1.702 | 450 → 264 | 50 → 50 |
| Quadrat-Drehling, 336 Fälle | 36 → 36 | 210 → 210 | 90 → 90 |

Der historische Suchweg wird zuerst vollständig wie zuvor ausgeführt, auch beim Anheben kleiner Belegungen. Nur nach einem abgeschlossenen Ausschluss greift die zusätzliche Suche über die affinen Isometrien der periodischen Platzmenge. Sie berücksichtigt alle ganzzahligen Versatzklassen der Gitterplätze einschließlich der Klasse einer vollen Parallelperiode. Alle 1.552 Altzeugen stimmten in den SVG-Linien und -Farbprimitiven der zentralen Periode, Erzeugern und erkannter Gruppe überein. Alle 186 Wechsel sind mit Motiv, Wahl, Seed und den beiden SVG-Belegen verzeichnet. Der unabhängige Detektor prüfte die erzeugte Operation und ihre doppelte Gleitverschiebung. [Alle Statuswechsel](../tools/truchet/nachweise/i-t4a/phase1/quadrat-statuswechsel.csv) · [Verteilungen je Variante](../tools/truchet/nachweise/i-t4a/phase1/quadrat-verteilung.csv) · [Neue 2×2-Vorrechnung neben dem historischen Vergleich mit 280/280](../tools/truchet/nachweise/i-t4a/phase1/quadrat-vorrechnung.jsonl)

## Bestandsprüfungen

Chrome 158.0.8127.37. Die direkten Off-Vergleiche mit dem sauberen 114a100a im selben Browser ergaben **60/60 bytegleiche PNGs** und ein bytegleiches SVG mit 48.552 Bytes. Die Haarlinienprobe ergab **0/127**. Der vorab versuchte Vergleich gegen die archivierten PNG-Dateien einer älteren Chrome-Sitzung ergab 0/60 Byteübereinstimmungen. Der direkte Referenzlauf erfolgte mit denselben aktuellen Einstellungen auf beiden Ständen. Sitzungsschema 2, Wiederherstellung und Größenfolge 1 → 2 → 1 bestanden. Im Sitzungsprüflauf dauerte ein synchroner Suchlimitfall 7,7 Sekunden bis zur Rückkehr der Bedienung. [PNG-Hashes](../tools/truchet/nachweise/i-t4a/phase1/aus-png.json) · [SVG](../tools/truchet/nachweise/i-t4a/phase1/aus-svg.txt) · [Sitzungsprotokoll](../tools/truchet/nachweise/i-t4a/phase1/session-final.log)

Der aktuelle I-T4-Schutz und die Funktionsprüfungen bestanden mit 23/23. Die drei bekannten roten Originalprüfungen sind separat protokolliert. I-T1 meldet die historische Pfadliste und die Rendererbytes (0/2). I-T2 meldet den historischen Hook-Hash (1/2). Der historische Hex-Browsertest verlangt in Zeile 79 den alten Ebenenfaktor. [I-T1](../tools/truchet/nachweise/i-t4a/phase1/it1-pin.txt) · [I-T2](../tools/truchet/nachweise/i-t4a/phase1/it2-pin.txt) · [Hex-Originaltest](../tools/truchet/nachweise/i-t4a/phase1/hex-original.txt)

```text
guard: changes against 114a100a: FAIL
  changed:   core/tiling.js
  changed:   core/truchet.js
guard: changes against b3651870: FAIL
  changed:   core/session-apply.js
  changed:   core/session.js
  changed:   core/tiling.js
  changed:   core/truchet.js
```

## Unabhängiger SVG-Nachweis

Alle **1.290 ausgegebenen Zeugen** bestanden die Abnahme, davon 1.122 aus der Kernmatrix und 168 aus der Größenreihe. Für jede Ausgabe enthält die Tabelle die unabhängig erkannte Gruppe des Gesamtbilds und der Ergebnisebene. Bei allen 698 Ausgaben mit gewählter Drehung bestanden zusätzlich die Farbproben am verankerten Zentrum. Das Protokoll erfasst je Isometrie die Widersprüche und die Anzahl gewerteter Proben. Nahe der auf 0,01 px gerundeten Konturen liegende Farbproben werden ausgelassen. Der Vektorvergleich untersucht zusätzlich Linienintervalle und sichtbare Polygone. [Detektortabelle](../tools/truchet/nachweise/i-t4a/phase1/hex-svg-zeugen.csv) · [Fehlfälle](../tools/truchet/nachweise/i-t4a/phase1/hex-fehlfaelle.csv) · [Farbproben](../tools/truchet/nachweise/i-t4a/phase1/farbe-final.json) · [Exportierte Prüfgeometrie](../tools/truchet/nachweise/i-t4a/phase1/hex-svg-pruefdaten.tar.gz)

**Grenzen.** Das Prioritätsverfahren vergleicht den erkannten Typ und die Orientierung. Bei Obergruppen bevorzugt es die kleinere Punktgruppenordnung und bei Gleichstand die primitive rechteckige Variante vor der zentrierten. Ein Budgetabbruch bleibt offen. Ein gefundener zusätzlicher versetzter Zeuge ist ein Existenznachweis. Ein fehlender Hinweis allein beweist, dass keine solche Alternative bekannt ist, nicht deren geometrischen Ausschluss. Für n > 4 ist die vollständige Rangsuche aus Speichergründen begrenzt. Die Dreieck-Spalte beschreibt die vorgesehene Verankerung für Phase 2.

**Sichttest-Stopp.** Die App steht für Philipps Prüfung auf dem Feature-Branch bereit.
