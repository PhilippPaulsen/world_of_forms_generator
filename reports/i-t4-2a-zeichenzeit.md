# I-T4 2a · Zwischenmessung zur Ergebnisübernahme

Ausgangscommit `5bcc17b8`, lokaler Arbeitsstand mit Worker. Chrome 158.0.8127.37, Viewport 1200 × 940, DPR 1, Canvas 600 × 600. Der lokale HTTP-Server und das Testskript öffnen jeweils einen eigenen Tab.

## Sichttest für Philipp

1. Im Feature-Arbeitsbaum `python3 -m http.server 18775 --bind 127.0.0.1` starten, sofern der Server noch nicht läuft. [Hex Lage 1 öffnen](http://127.0.0.1:18775/index.html?mode=advanced&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c).
2. Basisgröße 5 wählen. Truchet einschalten, Gruppe pg, erste Richtung, Anschluss frei und Seed 5 einstellen.
3. Bei Größe 2 die Fortschrittsanzeige beobachten. Während der Suche ist „Abbrechen“ sichtbar. Beim Durchlaufen bis zum Suchlimit soll „nicht nachgewiesen“ erscheinen. Ein geometrischer Ausschluss wäre falsch.
4. Größe 4 einstellen. Erwartet wird ein Zeuge für pg_a0. Beim Übernehmen dieses Bildes ist die Bedienung auf dem aktuellen Arbeitsstand noch über 200 ms blockiert.

## Messdaten

| Fall | Ergebnis | Größte gemessene Verspätung eines 16-ms-Timers |
|---|---|---:|
| Hex Lage 1, pg_a0, frei, Seed 5, n = 2 | Suchlimit | 76,4 ms |
| Hex Lage 1, pg_a0, frei, Seed 5, n = 4 | pg_a0 | 519,7 ms im letzten Lauf |
| Quadrat 65k, p4, frei, Seed 5, 2 × 2 | p4 | 4,7 ms |

Die Timerwerte erfassen auch Datenübergabe und Ergebnisübernahme. Sie messen die Verspätung des Timers und dienen als Näherung für die Blockierzeit. Vor dem Worker dauerte der synchrone Aufruf für die beiden Hex-Fälle 8.901 bzw. 877 ms.

Der Chrome-Profiler ordnet den langen Block nach der Worker-Antwort dem Aufruf von `redraw()` zu. Ein separater unveränderter Zeichenlauf benötigte 569,1 ms. Von 162 Aufrufen für Linien oder Flächen der Truchet-Ebene entfielen 148 auf Zellen außerhalb des Canvas. Allein diese Aufrufe beanspruchten 498,6 ms.

**Reversibler Versuch im Prüftab.** Nach sechs Aufwärm-Zeichenläufen mit Pixelauslesung wurden reguläres Zeichnen, derselbe Pfad mit Messinstrumentierung, Überspringen außen liegender Zellen und Rückkehr zum regulären Zeichnen verglichen. Jeder Pixelvergleich ergab 0 Abweichungen auf 360.000 Pixeln. Der optimierte Zeichenlauf dauerte 64,3 ms. Ein früherer Vergleich vor Stabilisierung der Pixelauslesung ergab 116.368 abweichende Pixel bereits zwischen regulärem und instrumentiertem Zeichnen ohne Überspringen. Die genaue Ursache dieses Kontrollbefunds ist offen. Der Versuch gilt für diesen einzelnen ungewarpten Fall.

**Vorgeschlagener Anschluss.** Im unabhängigen Zeichenpass der verwalteten Hex-Ebene eine Kennzeichnung an tileHex weiterreichen. Ausschließlich dort vor Flächen und Linien vollständig unsichtbare Zellen anhand der tatsächlichen Inhaltsgrenzen und des Strichüberstands auslassen. Bei Warp oder ungeklärtem Überstand bleibt der vorhandene Zeichenpfad aktiv. Der Versuch hat den Produktionsrenderer nicht verändert. Zur Abnahme stehen Bildgleichheit und der längste Hauptthread-Block mit dem tatsächlichen Anschluss noch aus.
