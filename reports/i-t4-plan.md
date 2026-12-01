# I-T4 · Plan zur Freigabe

Freigegeben am 1.12. mit Hex-Sechstel, Seitenmittendreieck, zusätzlicher p1-Mindestwahl im Dreieck und Erweiterung des Farbflächenanschlusses. Stufen 1a und 1b umfassen gerade Verbindungen und Drehlinge. Kurven und Freihandlinien erhalten eine eigene Stufe 3 mit Plan und Freigabe. Der folgende Text dokumentiert die Entscheidungsvorlage.

**Seite 1 · Geometrie und Katalog**
Ausgangspunkt ist `feature/truchet-quarter` bei `13a6da13`. Bezugssystem ist das feststehende Motiv. Die gewählte Gruppe gibt die Mindestsymmetrie an. [A1 § 2.1](</Users/flipmac/.codex/attachments/4fe097db-4346-46ba-b724-95aa64fe69c9/Eingefügter Text.txt>) · [I-T2 Plan B](i-t2-plan-b.md) · [I-T3 Plan](i-t3-plan.md)

**Hexagon.** Sechs Radien zu den Ecken zerlegen die Masche in sechs gleichseitige Dreiecke. Empfehlung: das Sechstel an der ersten Randkante übernehmen, mit sämtlichen Linien und Farbflächen. Es enthält zwei A1-Fundamentalsektoren und bewahrt deren etwaige Unterschiede. An einem festen Dreiecksplatz bietet D3 höchstens sechs Zustände. Die Alternative aus zwölf rechtwinkligen 30°–60°–90°-Sektoren erlaubt feinere Platzierung, entnimmt dem Motiv aber nur ein Zwölftel. Das ungleichseitige Dreieck besitzt am festen Platz nur den Identitätszustand. Seine gedrehten und gespiegelten Bilder gehören zu anderen Platzlagen.

**Dreieck.** Drei geometrisch sinnvolle Zuschnitte führen zu unterschiedlichen Bildern:

| Zuschnitt | Inhalt und Folge |
|---|---|
| **Vier Seitenmittendreiecke** (Empfehlung) | Drei aufrechte Plätze und ein umgekehrter. Das erste Eckdreieck liefert ein Viertel, bis zu sechs D3-Zustände und gleich lange Nähte. Es ist kein Drehsektor um die Maschenmitte. Die Mitte und die drei äußeren Plätze bilden verschiedene Bahnen der Maschensymmetrie. |
| **Drei Drehsektoren** | Schwerpunkt und je eine Außenkante bilden ein 30°–30°–120°-Dreieck. Es bewahrt ein Drittel des Motivs, hat am festen Platz höchstens zwei Zustände und stellt drei Plätze pro Grundmasche bereit. Für mindestens vier Plätze braucht es eine Verfeinerung. Ein um 60° versetzter Sektor zwischen den Seitenmitten über eine Ecke ergibt ein spiegelsymmetrisches Viereck, ebenfalls mit höchstens zwei Zuständen. |
| **Sechs A1-Fundamentalsektoren** | Schwerpunkt, Ecke und benachbarte Seitenmitte bilden ein 30°–60°–90°-Dreieck. Sechs Plätze bilden die D3-Symmetrie der Masche direkt ab. Pro festem Platz bleibt nur ein Zustand, die Freiheit der Seed-Belegung sinkt entsprechend. |

Für jeden Zuschnitt gilt: Zustände sind die Isometrien der **Platzform** modulo Stabilisator ihres ausgeschnittenen, gefärbten Inhalts. Eine feste Referenzabbildung bringt sie in jeden Platz. Jede dort wirkende Achse oder Drehung muss Linien **und** Farben erhalten. Die Unterteilung ändert die möglichen Belegungen eines Motivs und kann Gruppen ausschließen.

**Vollständiger Typen- und Richtungskatalog.** Das 60°-Raster hat Drehordnungen 1, 2, 3, 6 und sechs ungerichtete Spiegelrichtungen. Relativ zur ersten Gitterrichtung bilden A = {0°, 60°, 120°} und B = {30°, 90°, 150°} die zwei Klassen. P bezeichnet die drei senkrechten Paare {0°,90°}, {30°,120°}, {60°,150°}. Rechteckige Unterperioden ermöglichen die rechteckigen Gruppentypen. [I-T2-Herleitung](i-t2-plan-b.md) · [IUCr-Gruppentabellen](https://it.iucr.org/Ab/ita.pdf#page=18)

| Typ und angebotene Richtungen | Hexagon | Dreieck, exakt möglich |
|---|---|---|
| p1, p2 · ohne Achsenwahl | beide | p2 |
| pm, pg, cm · je alle sechs Einzelrichtungen | alle | — |
| pmm, pgg, cmm · je die drei Paare P | alle | alle |
| pmg · sechs Richtungen der reinen Spiegelachse, Gleitachse quer | ja | ja |
| p3, p6 · ohne Achsenwahl | beide | p6 |
| p3m1, p31m · je Spiegeltripel A und B als Kandidaten | beide | — |
| p6m · beide Achsenklassen gemeinsam | ja | ja |

Damit wächst Hex von fünf auf **14 Typen**. Die neun Einträge der ersten vier Zeilen kommen hinzu. Dreieck behält die **sieben I-T1-Typen**. Die App setzt Down durch (u,v) ↦ (N−u,N−v) ein. Die Halbwendung um die gemeinsame Kantenmitte erzwingt mindestens p2. Zusammen mit 120° ergibt sich Drehordnung 6. Für p3m1 liegen alle dreizähligen Zentren auf Spiegeln, bei p31m gibt es auch Zentren abseits davon. Die primitive Periode entscheidet, welches Tripel welchen Typ realisiert. Die Tabelle ergibt 42 Hex- und 18 Dreiecks-Richtungskandidaten vor der Lagen- und Motivprüfung. [App-Kachelung](../core/tiling.js#L776) · [P-T-Messung](../../truchet-worktree/proto/truchet/BERICHT.md) · [IUCr p3m1](https://it.iucr.org/Ac/ch2o2v0001/sgtable2o2o014/)

<div style="break-before: page"></div>

**Seite 2 · Umsetzung und Abnahme nach Freigabe**

**Lagen und Anschluss.** Für jede Größe die zwölf linearen Rasterisometrien mit allen Versätzen kombinieren, die einen Referenzplatz deckungsgleich auf einen Zielplatz abbilden. Modulo Maschenperioden deduplizieren. Aus den affinen Abbildungen Fixzentren, Achsenversätze und Gleitwege bestimmen. Das erfasst unter anderem sechs-, drei- und zweizählige Zentrumslagen an Rasterecken, Dreiecksschwerpunkten und Kantenmitten sowie zulässige verschobene Lagen. Beide Hex-Lagen separat in Canvas-Koordinaten ausweisen. Ein Erzeuger muss die Platzmenge respektieren, ein Gleitweg die erforderliche halbe Translation erlauben. Im Inneren einer gemeinsamen Seite zählen Linienenden am exakt gleichen Punkt paarweise mit Vielfachheit. An einer Ecke mit Enden müssen mindestens zwei verschiedene **platzierte** Kacheln beitragen, auch über Periodengrenzen. Bei gleichseitigen Unterdreiecken treffen sechs zusammen, bei anderen Zuschnitten gilt die tatsächliche Nachbarschaft. „Frei“ hebt nur die Anschlussprüfung auf.

**Größe und Status.** Bei Unterteilung jeder Sechstelseite in n Teile entstehen im Hexagon 6n² Plätze, beim Seitenmittenviertel im Dreieck 4n². n=1 füllt eine Ausgangsmasche. Superzelle, Maßstab und Rotation 0 bleiben wie bei der Basis. Linien und Farbpolygone rational clippen, gleiche Schnittpunkte gemeinsam referenzieren. Reguläre Knoten nur bis Ordnung 12, in Hex-Lage 2 bis 9 mit Sechstel-Zählern. Andere gültige Schnittpunkte als freie Knoten übernehmen. Kleinste Belegungen vollständig zählen, größere mit begrenzter Suche prüfen. Zeuge → „erfüllbar“, abgeschlossener Ausschluss → „geometrisch nicht erfüllbar“ mit Grund, Ressourcenlimit → „nicht nachgewiesen“. Kein Startmotiv vorgeben.

**Stufen.** Zuerst Hex mit p1, pm, p3 und p6m direkt in der App, dann Sichttest. Danach Dreieck mit p1 (freie Belegung), pmm, p6 und p6m, erneut Sichttest. Für den verlangten p1-Stepper zeigt „gewählt → erkannt“ die tatsächliche Gruppe, etwa „p1 → p2“. Empfehlung: p1 als Mindestwahl zusätzlich zu den sieben exakt möglichen Typen kennzeichnen. Stufe 2 ergänzt beide Kataloge, Richtungsstepper und den unabhängigen Nachweis am periodisch gekachelten SVG. Linien und sichtbare Farbregionen für Gesamtbild und Ergebnisebene getrennt prüfen, zusätzliche Isometrien nennen. Beim Wechsel von Motiv, Größe oder Orientierung den Status neu bestimmen.

**Prüf- und Messdaten.** App-Beispiele sind Hex-Lage 1 mit 43e+97e+98i+99c und Lage 2 mit 65a+75l+77c (Bestandsreferenzen 217/46 Flächen) sowie Dreieck Ordnung 3 mit 21a+22e. Für jede Form zusätzlich ein asymmetrisches App-Motiv ohne erzwungene Quellsymmetrie, mit langer schräger Verbindung über mehrere Sektoren und zwei verschiedenfarbigen Teilflächen als V2-JSON sichern. Philipp kann dafür eigene Exporte benennen. Je Verfeinerung klein beginnen, dann 6, 8, 16 Seitenabschnitte als Lastproben ausweisen. Gleiche Fenstergröße, DPR, Seeds und sichtbare Zellen protokollieren. Messen: Flächen je Zelle × sichtbare Zellen, Such-, Canvas- und Exportzeit sowie SVG-/PNG-Bytes. Dezente Warnung ab 8 000 Polygonen. [Hex-Referenzen](i-t1.md)

**Schutzentscheidung.** Der vorhandene Anschluss in `computeLayerCellFaces()` prüft zweimal ausdrücklich auf Quadrat. Der I-T2-Test pinnt seine Diff-Bytes. Für die kompilierten Farbpolygone beider neuen Formen beantrage ich die Erweiterung genau dieses Anschlusses auf die aktive, formgleiche Truchet-Ebene. Originaltest unverändert protokollieren (erster Teil erwarteter Konflikt, zweiter Teil muss bestehen), neuer I-T4-Test pinnt den erweiterten Anschluss. Beide Guards wörtlich, historische I-T1-Pins, Quadrat-Regression, Truchet aus 60/60 PNGs und SVG bytegleich zu 114a100a sowie Haarlinien 0/127 prüfen. [Renderer](../core/tiling.js#L183) · [Schutztest](../tools/truchet/quarter-protection.test.cjs)

**Philipps Sichttest nach der jeweiligen Umsetzung**

1. Im Projektordner `truchet-quarter-worktree` mit `python3 -m http.server 18775 --bind 127.0.0.1` starten. [Hex-Beispiel](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=hex&ordnung=3&lage=1&group=6%2A&lines=21a%2C22c) oder [Dreieck-Beispiel](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=triangle&ordnung=3&lage=1&group=3%2A&lines=21a%2C22e) öffnen.
2. Neben Morph **Truchet** einschalten. Gruppe, verfügbare Orientierung und Größe wechseln. Bei „erfüllbar“ muss das Bild die gewählte Achse oder Drehung samt Farben einhalten. Fehlende Mindestsymmetrie oder eine vertauschte Farbe ist ein Fehler.
3. **Lückenlos** wählen, die Maschengrenze prüfen, dann **frei** wählen. Ein einzelnes offenes Nahtende im lückenlosen Muster ist ein Fehler. Seed würfeln und den vorherigen Seed erneut eingeben. Das vorherige Bild muss zurückkehren.
4. SVG und PNG exportieren, mit dem Canvas vergleichen und Truchet ausschalten. Fehlende Teilflächen, mitexportierte Bedienelemente oder ein verändertes Ausgangsbild als Abweichung mit Form, Lage, Gruppe, Größe, Anschluss und Seed melden.
