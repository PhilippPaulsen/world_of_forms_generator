# I-T4 · Hexagon, Stufe 1a

**Für Philipps Sichttest.** Ausgangsstand `feature/truchet-quarter`, `13a6da13`. Im Hexagon verwendet die App das gleichseitige Sechstel zwischen Mittelpunkt und erster Randkante. Es enthält die ausgeschnittenen Linien und Farbflächen des aktuellen Motivs. Die Basis bleibt sichtbar. Zur Wahl stehen **p1, pm mit sechs festen Achsrichtungen, p3 und p6m**. Die beiden Hex-Lagen benutzen dasselbe kartesische Bezugssystem.

## Sichttest für Philipp

1. Im Terminal `python3 -m http.server 18775 --bind 127.0.0.1 --directory "/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree"` starten, falls der Server noch nicht läuft. [Sichttest mit den beiden Farbmotiven öffnen](http://127.0.0.1:18775/tools/truchet/i-t4-sichttest.html). **Drehling öffnen** anklicken. Ein eigener App-Tab zeigt ein dreizähliges Motiv in Rot und Blau. Alternativ direkt die [Hex-Referenz Lage 1](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c) oder [Lage 2](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=2&lage=2&group=6%2A&lines=65a,75l,77c) öffnen.
2. Neben **Morph** auf **Truchet** klicken. Bei Größe 1 enthält die Masche sechs Dreiecke. Auf **pm** gehen und die Orientierung wechseln. Das Icon und der Tooltip zeigen die Spiegelachse am feststehenden Canvas. Bei **p3** muss eine 120°-Drehung Linien und Farben erhalten. Bei **p6m** müssen zusätzlich die Spiegelungen und die 60°-Drehung passen. Am Drehling ist p6m bei Größe 1 ausgegraut. An den beiden Referenzmotiven gibt es dafür Zeugen. Eine fehlende gewählte Symmetrie oder eine vertauschte Farbe ist ein Fehler.
3. **Asymmetrisches Motiv öffnen** und Truchet einschalten. **Lückenlos** und **frei** vergleichen. Ein einzelnes offenes Ende an einer periodischen Naht ist im lückenlosen Modus ein Fehler. Größe 2 wählen (24 Plätze), Seed auf 17 setzen, würfeln und erneut 17 eingeben. Bei unveränderten übrigen Einstellungen muss das vorige Bild zurückkehren.
4. Über die App **SVG** und **PNG** exportieren und mit dem Bild vergleichen. Fehlende Farbflächen oder eine mitexportierte Truchet-Leiste bitte melden. Truchet wieder ausschalten. Das Ausgangsbild muss zurückkehren. Bei Kurven oder Freihandlinien muss die Leiste auf die derzeit unterstützten geraden Verbindungen hinweisen.
5. Rückmeldung bitte mit Motiv, Hex-Lage, Gruppe/Richtung, Größe, Anschluss, Seed und Screenshot.

## Messdaten und Symmetrienachweis

Chrome 158.0.8127.37, 1200 × 940 CSS-Pixel, DPR 1, Basisgröße 5. Alle vier Abnahmemotive wurden in beiden Anschlussmodi mit Seeds 5, 17 und 31 geprüft. Die 216 Fälle der kleinsten Masche verteilen sich auf neun Gruppen-/Richtungswahlen. **150 Zeugen, 66 abgeschlossene Ausschlüsse, 0 offene Fälle, 0 Fehlfälle**. Die eigene I-T4-Geometrie des Compilers prüft die gewählten Erzeuger an den periodischen sichtbaren Linien und Farbgrenzen mit Basis. Der unabhängige SVG-Detektor für das 60°-Gitter folgt in Stufe 2. [Browserdaten und erkannte Gruppen](../tools/truchet/nachweise/i-t4a/messung.json)

| Motiv | Zustände des Sechstels | Zeugen / Ausschlüsse | Sichtbelege bei Seed 5, lückenlos |
|---|---:|---:|---|
| lage1 | 3 | 54 / 0 | [p1](../tools/truchet/nachweise/i-t4a/lage1-p1.png) · [pm_a0](../tools/truchet/nachweise/i-t4a/lage1-pm_a0.png) · [p3](../tools/truchet/nachweise/i-t4a/lage1-p3.png) · [p6m](../tools/truchet/nachweise/i-t4a/lage1-p6m.png) |
| lage2 | 3 | 54 / 0 | [p1](../tools/truchet/nachweise/i-t4a/lage2-p1.png) · [pm_a0](../tools/truchet/nachweise/i-t4a/lage2-pm_a0.png) · [p3](../tools/truchet/nachweise/i-t4a/lage2-p3.png) · [p6m](../tools/truchet/nachweise/i-t4a/lage2-p6m.png) |
| hex-drehling | 6 | 30 / 24 | [p1](../tools/truchet/nachweise/i-t4a/hex-drehling-p1.png) · [pm_a0](../tools/truchet/nachweise/i-t4a/hex-drehling-pm_a0.png) · [p3](../tools/truchet/nachweise/i-t4a/hex-drehling-p3.png) · [p6m](../tools/truchet/nachweise/i-t4a/hex-drehling-p6m.png) |
| hex-frei | 6 | 12 / 42 | [p1](../tools/truchet/nachweise/i-t4a/hex-frei-p1.png) · [pm_a0](../tools/truchet/nachweise/i-t4a/hex-frei-pm_a0.png) · [p3](../tools/truchet/nachweise/i-t4a/hex-frei-p3.png) · [p6m](../tools/truchet/nachweise/i-t4a/hex-frei-p6m.png) |

Für die kleinste Masche wurden alle Belegungen vollständig gezählt und über verschiedene Achsen- bzw. Zentrumslagen dedupliziert. Bei p1 gibt es für die Referenzen je **3 lückenlose und 729 freie** Belegungen. Beim Drehling gibt es **46 656** in jedem Anschlussmodus und **keine** für p6m. Der festgehaltene Dreiecksplatz verlangt eine Spiegelinvarianz, die sein rot-blauer Inhalt in keiner seiner sechs Lagen besitzt. [Zahlen für alle Richtungen und Motive](../tools/truchet/nachweise/i-t4a/kleinste-masche.json)

**Achsrichtung.** Die Bezeichnungen a0, b30, a60, b90, a120, b150 beziehen sich auf die erste Speiche. In Lage 1 und 2 entsprechen sie am regulären Canvas 60°, 90°, 120°, 150°, 0° und 30° im Uhrzeigersinn ab der Waagerechten. Der Tooltip berechnet den Winkel aus den tatsächlichen Außenecken. Eine Drehung der ganzen Zeichenfläche kann diese Anzeige ändern. Translationen, Zentren und Spiegelachsen werden modulo der zwei Hex-Perioden behandelt. Feste Plätze verwenden nur invariante Zustände. Seitenenden werden als Multimengen verglichen, an den sechsfachen Ecksternen zählt der Beitrag verschiedener platzierter Kacheln.

**Erkennungsfehler während der Entwicklung.** Bei freien Lage-2-Belegungen meldete die Erkennung unter anderem für p3 bei allen drei Seeds fälschlich p1. Ursache war ein Streckenende genau am rechten Periodenrand, das beim Vergleich der Eckmerkmale fehlte. Der Vergleich berücksichtigt jetzt die Werte von beiden Seiten der Naht. Der eigene Regressionstest und die Wiederholung der 216 Fälle bestehen. Vor Ausgabe einer Belegung werden die gewählten Erzeuger nochmals direkt auf dem sichtbaren periodischen Muster geprüft.

**Referenzflächen.** Das ursprüngliche P-T-Exportverfahren mit 300-Pixel-Gitter und Basisgröße 4 ergibt auf 114a100a und auf dem Feature **217/46**. Der echte 600-Pixel-App-Canvas und sein Export liefern für Lage 2 bereits auf 114a100a **67**, ebenso das Feature. Lage 1 im Browser hat **217**. Die Liniencodes und Knotenpaare stimmen überein. Die zwei Verfahren werden getrennt als Referenzen verwendet.

### Lastproben

Alle Zeilen verwenden p1, freien Anschluss, Seed 5 und 39 sichtbare Zellen. Zeiten sind Einzelmessungen in ms. „Canvas“ umfasst den App-Redraw, „PNG“ die Kodierung. SVG und PNG in Bytes. Bei einer Ressourcengrenze wurde kein Truchet-Bild zur Messung ausgegeben.

| Motiv | n | Polygone/Zelle × Zellen | Suche | Canvas | SVG | PNG | SVG-Bytes | PNG-Bytes |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| lage1 | 6 | 9072 × 39 = 353808 | 0.4 | 2291.1 | 2325.3 | 9.5 | 199000997 | 174916 |
| lage1 | 8 | Nicht nachgewiesen · Geometriebudget | — | — | — | — | — | — |
| lage1 | 16 | Nicht nachgewiesen · Geometriebudget | — | — | — | — | — | — |
| lage2 | 6 | 3024 × 39 = 117936 | 0.2 | 813.4 | 796.6 | 13.4 | 75473928 | 333626 |
| lage2 | 8 | 5376 × 39 = 209664 | 0.6 | 1847.3 | 1827.3 | 7.0 | 132954218 | 259336 |
| lage2 | 16 | Nicht nachgewiesen · Geometriebudget | — | — | — | — | — | — |
| hex-drehling | 6 | 432 × 39 = 16848 | 0.5 | 479.7 | 268.7 | 12.0 | 17774655 | 460052 |
| hex-drehling | 8 | 768 × 39 = 29952 | 0.5 | 652.1 | 629.9 | 13.8 | 31409076 | 516077 |
| hex-drehling | 16 | Nicht nachgewiesen · 5 000 freie Knoten | — | — | — | — | — | — |
| hex-frei | 6 | 432 × 39 = 16848 | 0.2 | 482.9 | 273.3 | 11.6 | 17622141 | 434741 |
| hex-frei | 8 | 768 × 39 = 29952 | 0.4 | 678.5 | 655.7 | 13.8 | 31256562 | 488038 |
| hex-frei | 16 | Nicht nachgewiesen · 5 000 freie Knoten | — | — | — | — | — | — |
| lastdreieck | 6 | 216 × 39 = 8424 | 0.6 | 114.1 | 75.2 | 18.0 | 9369255 | 422804 |
| lastdreieck | 8 | 384 × 39 = 14976 | 0.8 | 164.7 | 153.0 | 10.8 | 16482667 | 471718 |
| lastdreieck | 16 | 1536 × 39 = 59904 | 2.2 | 1569.7 | 1568.6 | 7.6 | 66246261 | 240889 |

Die Warnschwelle beträgt 8 000 Polygone pro Frame. Das einfache Lastdreieck erreicht bei n=16 **1 536 Plätze und 59 904 Polygone pro Frame**. Größere n bleiben wählbar. Der Prototyp begrenzt die Zahl der Plätze und das Produkt aus Plätzen und Motivprimitiven jeweils auf 20 000 und übernimmt die bestehende Sitzungsgrenze von 5 000 freien Knoten. Bei großen Suchräumen wird eine erfolglose begrenzte Suche als „nicht nachgewiesen“ ausgewiesen. Reguläre Knoten behalten die IDs der Basis einschließlich der Sechstelkoordinaten in Lage 2. Weitere Schnittpunkte werden als freie Knoten geführt. Die App liefert Flächenknoten mit Pixel-IDs. I‑T4 ordnet ihnen exakte rationale Schnittpunkte der Quellgeraden zu. Eine mehrdeutige Zuordnung führt zu „nicht nachgewiesen“.

### Bestand und Bedienung

- Quadrat-Drehling, 336 Fälle: **36 Zeugen, 210 Ausschlüsse, 90 nicht nachgewiesen, 0 Fehlfälle**. Für alle Zeugen hat der unveränderte I-T3-Detektor das gekachelte SVG einschließlich Rot und Blau geprüft. Bestehende I-T3-Matrix: **2 016 Fälle, gleiche Verteilung wie bei I-T3, 0 Fehlfälle**. Vorrechnung **280/280**. [Aggregate](../tools/truchet/nachweise/i-t4a/quadrat.json)
- Truchet aus: **60/60 PNG-Dateien bytegleich** zu 114a100a im selben Chrome, bei DPR 1 und 2. SVG bytegleich, 48 552 Bytes. Haarlinienprobe **0/127**. [Bild- und SVG-Hashes](../tools/truchet/nachweise/i-t4a/truchet-aus.json) · [Haarlinien](../tools/truchet/nachweise/i-t4a/haarlinien.json)
- Der Start über die Farbfixture, beide Stepper, Rückkehr zum Ausgangsseed sowie der Session-Rundlauf mit n=2, p3 und freiem Anschluss wurden im Browser geprüft. Das SVG blieb nach Wiederherstellung bytegleich. Vor I-T4 meldete der Quadrat-Quadrantenmodus „Quadrant benötigt gerade Linien.“ Die Meldung ist jetzt für **Kurven und Freihandlinien in allen drei Formen** eindeutig. Die App entfernt währenddessen die verwaltete Ebene. [Bediennachweis](../tools/truchet/nachweise/i-t4a/bedienung.json) · [Sechs Kurvenprüfungen](../tools/truchet/nachweise/i-t4a/messung.json)

### Dreieck · nur geometrische Vorschau

| Anordnung der Down-Kopie | Geometrische Folge |
|---|---|
| Bestehende Halbwendung um die gemeinsame Kantenmitte | Mindestens p2. Eine zusätzliche 120°-Symmetrie hebt die Drehordnung auf 6. |
| Spiegelung an **einer** festgelegten gemeinsamen Kante, anschließend die beiden vorhandenen Translationen | Mindestens eine echte Spiegelachse. Bei generischem Inhalt liefert das zentriert-rechteckig beschreibbare Translationsgitter **cm**. **pm** kommt bei einer zusätzlichen Unterperiode infrage, wenn das primitive Gitter bezüglich der Achse rechteckig wird. Weitere Achsen oder Drehungen können etwa pmm, cmm oder p6m ergeben. |
| Spiegelung an **jeder** Kante als eigene Forderung | Zwei Spiegelungen an Kanten mit 60° Schnittwinkel erzeugen eine 120°-Drehung. Die drei Kanten erzeugen die Dreiecks-Spiegelgruppe p3m1; zusätzliche Symmetrien des Inhalts können sie erweitern. Dies stellt andere Bedingungen an die Perioden als die einzelne gespiegelte Down-Kopie. |

Diese Alternativen sind geometrische Folgerungen, bislang ohne App-Zeugen für die alternative Down-Anordnung. Beide Dreieck-Fixtures sind vorbereitet. Die Entscheidung über Down bleibt bei Philipp. **Stufe 3** erhält vorab einen eigenen Plan für die exakte Bézier-Teilung, den geschützten Anschluss im Linienrenderer mit Diff-Skizze, Freihandlinien, Nahttangenten und Symmetrienachweis.

### Schutz und Änderungen

I-T4 samt bestehenden Compiler-, Viertel-, Dreh- und Sessionprüfungen **18/18**. Der unveränderte I-T2-Schutztest hat den freigegebenen Konflikt im ersten Teil, sein zweiter Teil besteht. Der I-T1-Test protokolliert die historischen beiden Konflikte. [I-T4 und Begleittests](../tools/truchet/nachweise/i-t4a/i-t4-tests.txt) · [I-T2 wörtlich](../tools/truchet/nachweise/i-t4a/i-t2-schutz.txt) · [I-T1 wörtlich](../tools/truchet/nachweise/i-t4a/i-t1-schutz.txt)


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

Einzige Änderung im Renderer gegenüber I-T3 in `computeLayerCellFaces()`

```diff
diff --git a/core/tiling.js b/core/tiling.js
index 9723813d..a0fd2106 100644
--- a/core/tiling.js
+++ b/core/tiling.js
@@ -183 +183 @@ function computeLayerCellFaces() {
-    const quarter = l => l.isTruchet === true && currentShape === 'square' && l.shape === 'square' && l.quarterFaces &&
+    const quarter = l => l.isTruchet === true && l.shape === currentShape && ['square', 'hex', 'triangle'].includes(l.shape) && l.quarterFaces &&
```
