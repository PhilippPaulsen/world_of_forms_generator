# I-T4 · Dreieck 2a und bedienbare Suche

Prüfbasis ist `5bcc17b8` auf `feature/truchet-quarter`. Die erste Dreieckstufe bietet p1, pmm mit drei Richtungen, p6 und p6m. Alle 30 ausgegebenen Zeugen der Kernmatrix erfüllten die gewählte Mindestsymmetrie im SVG. Für den Sichttest sämtliche Gruppen am **Kontrollmotiv** durchgehen. Der farbige Drehling zeigt, wie stark eine sichtbare Basis die erfüllbaren Gruppen einschränken kann.

## Sichttest für Philipp

1. Im Verzeichnis `truchet-quarter-worktree` bei Bedarf `python3 -m http.server 18775 --bind 127.0.0.1` starten. Den lokalen Einstieg öffnen. Die Motivschaltflächen laden die echte App in einem eigenen Tab. [Dreieck-Sichttest](http://127.0.0.1:18775/tools/truchet/i-t4-dreieck-sichttest.html)
2. **Drehling öffnen**, Truchet einschalten, **p1**, Anschluss **frei**, Größe **2**, Seed **5** wählen. Rote und blaue Teilflächen sowie die Anzeige **p1 → p2** müssen erscheinen. Seed wechseln und zurück auf 5 stellen. Das erste Bild muss wiederkehren. Bei „lückenlos“ ist der Ausschluss dieses Motivs erwartet. [Bild](../tools/truchet/nachweise/i-t4a/phase2a/dreieck-drehling.png)
3. **Kontrollmotiv mit sichtbaren Achsen öffnen**, Truchet einschalten, Größe 2 wählen. Zwischen p1, pmm, p6 und p6m wechseln. Der Richtungsstepper erscheint bei pmm. Alle drei senkrechten Achsenpaare durchgehen. Bei diesem Motiv erkennt die App jeweils p6m. Der Tooltip nennt Achsrichtung, Punktgruppentyp, Zentrum der Ausgangsmasche und gegebenenfalls den Versatz. [Bild](../tools/truchet/nachweise/i-t4a/phase2a/dreieck-p6m.png)
4. Bei p6m die Größen **1, 2, 3, 4, 6, 8** durchgehen. Die Anzahl der Plätze wächst von 4 auf 256. Die kleine Dreiecksseite bleibt bei Basisgröße 5 etwa 60 px lang, bei Basisgröße 4 etwa 75 px. Der Anker ist der **Schwerpunkt des sichtbaren Basisdreiecks**. Er liegt bei den beiden Basisgrößen 17,32 bzw. 21,65 px unter der Canvas-Mitte. Beim Kontrollmotiv mit Basisgröße 5 liegt das nächste Sechszentrum 34,64 px vom Schwerpunkt entfernt. Ein wanderndes Gitter, geänderte Kachelgröße oder fehlender Versatzhinweis wäre ein Fehler. Die Basis bleibt sichtbar.
5. Größe 1 → 2 → 1 schalten und eine Sitzung mit Größe 2 speichern und laden. Bild, Gruppenauswahl und Seed müssen zurückkehren. PNG und SVG während der Suche zeigen den zuletzt angewendeten Beitrag der Ergebnisebene. Beim erstmaligen Einschalten ist bis zum ersten Zeugen die Basis sichtbar.
6. Für einen gut sichtbaren **Abbruch** das Hex-Motiv über den Link öffnen, Basisgröße 5 wählen und Truchet einschalten. **pg**, erste Richtung, Größe 2, frei, Seed 5 einstellen. Während „Orientierungen werden geprüft“ oder „Belegungen und Symmetrien werden geprüft“ auf **Abbrechen** klicken. Erwartet sind die Abbruchmeldung und die zuletzt angewendete Ebene. Danach rasch zwei Seeds eingeben. Nur der letzte Auftrag darf eine Ebene ersetzen. Ohne Abbruch endet dieser konkrete Fall am Suchlimit. [Hex-Langläufer](http://127.0.0.1:18775/index.html?mode=advanced&v=2&shape=hex&ordnung=4&lage=1&group=6%2A&lines=43e,97e,98i,99c)

## Dreieck, Nachweis und Suchstufen

Das erste Eckdreieck liefert die Linien und geschnittenen Farbflächen. Die bis zu sechs D3-Zustände wirken mit den Gruppenoperationen auf die Plätze. Eine aufrechte Supermasche enthält 4n² Plätze. Die Halbwendung um die gemeinsame Kantenmitte bestimmt die auf dem Kopf stehende Nachbarmasche. Die Seitenenden und Ecksterne werden periodisch über beide Dreiecke geprüft. Eine Spiegelung als alternatives Verfahren für die Nachbarmasche würde die erzwungene Halbwendung verändern. Die Implementierung verwendet die Halbwendung.

Gemessen wurde am Bild mit sichtbarer Basis und separat am Beitrag der Ergebnisebene. Der Prüfer liest die exportierten Pfade und Polygone, berücksichtigt deren Farben und vergleicht die Isometrien auf dem periodischen 60°-Gitter. Für die Bedingung „erfüllbar“ zählt das Gesamtbild. Bei p1 kontrolliert der Prüfer außerdem die durch Up/Down erzwungene Halbwendung an der Kante. Die Filterung ignoriert Farbproben unmittelbar an gerundeten Vektorkonturen. Die Linien gehen separat in den Vektorvergleich ein.

| Wahl | Bevorzugtes Element am Schwerpunkt | Ergebnis am Kontrollmotiv, Basisgröße 5 |
|---|---|---|
| p1 | Freie Mindestwahl, ohne Ankerzwang | p6m, Stufe 2 |
| pmm, alle drei Orientierungen | Zweizentrum im Schnitt zweier senkrechter Spiegel | p6m, Stufe 4, 17,32 px Versatz |
| p6 | Sechszentrum | p6m, Stufe 4, 34,64 px Versatz |
| p6m | Sechszentrum auf beiden Spiegelklassen | p6m, Stufe 3, 34,64 px Versatz |

Im Seitenmittengitter hat der Basisschwerpunkt die Koordinaten (2/3, 2/3) relativ zur ersten Ecke und den beiden halben Kantenzügen. Eine Halbwendung dort würde den Rasterursprung auf (4/3, 4/3) abbilden. Auch die 60°-Drehung um diesen Punkt erhält die Plätze nicht. Damit sind die zentrierten Stufen bei pmm, p6 und p6m durch die Platzgeometrie ausgeschlossen. Die zulässigen versetzten Zentren werden nach Abstand geprüft. Die vier Stufen sind zentriert exakt, zentriert mit kleinster Obergruppe, versetzt exakt und versetzt mit kleinster Obergruppe. Die erste und dritte Stufe unterscheiden sich in der Lage des Zentrums. Die Farbe muss bei allen Stufen erhalten bleiben. Ein erschöpftes Suchbudget ergibt „nicht nachgewiesen“. Für einen geometrischen Ausschluss müssen sämtliche zulässigen Lagen erledigt sein. Der Seed wählt innerhalb der festgestellten Stufe.

### Kernmatrix, Basisgröße 5

Vier Motive × sechs Gruppenwahlen × zwei Größen × zwei Anschlüsse × drei Seeds. Bei den Zeugen zeigt die Tabelle die Anzahl je Suchstufe. Identische Statusverteilung bei der zusätzlichen Kontrolle mit Basisgröße 4.

| Gruppe | Fälle | Stufe 1 | Stufe 2 | Stufe 3 | Stufe 4 | Geometrisch ausgeschlossen | Suchlimit | Fehlfälle |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| p1 | 48 | 0 | 30 | 0 | 0 | 18 | 0 | 0 |
| pmm_a0 | 48 | 0 | 0 | 0 | 0 | 48 | 0 | 0 |
| pmm_b30 | 48 | 0 | 0 | 0 | 0 | 48 | 0 | 0 |
| pmm_a60 | 48 | 0 | 0 | 0 | 0 | 48 | 0 | 0 |
| p6 | 48 | 0 | 0 | 0 | 0 | 48 | 0 | 0 |
| p6m | 48 | 0 | 0 | 0 | 0 | 48 | 0 | 0 |

Von den 258 Ausschlüssen entfallen 216 auf die sichtbare Komposition, 24 auf feste Plätze und 18 auf die Naht. Die beiden Farbquellen stammen aus den App-Exporten für Drehling und freies Motiv. Hinzu kommen eine lange schräge Verbindung und eine asymmetrische Dreiecksfigur aus deren Knoten. Für diese Motive liefert p1 im freien Modus p2. Das zusätzliche Kantenmotiv liefert Beispiele für alle Gruppen. Bei zwei Basisgrößen, n = 1 und 2, beiden Anschlüssen und drei Seeds kamen 144 Kontrollzeugen hinzu. Bei n = 3, 4, 6 und 8 lieferten alle 48 Größenproben einen Zeugen. Über beide Basisgrößen bestanden **252 SVG-Zeugen** den unabhängigen Nachweis mit **218.823 gewerteten Farbproben**. Im Größenvergleich blieben alle drei Kanten des ausgewählten Platzes am ursprünglichen Gitterpunkt. Die Restabweichung unter 0,012 px entspricht der SVG-Koordinatenrundung. [Kerndaten](../tools/truchet/nachweise/i-t4a/phase2a/dreieck-final.jsonl.gz) · [SVG-Detektor](../tools/truchet/nachweise/i-t4a/phase2a/dreieck-final-detektor.jsonl.gz) · [Größenreihe](../tools/truchet/nachweise/i-t4a/phase2a/groessen-detektor.jsonl.gz) · [Kantenmessungen](../tools/truchet/nachweise/i-t4a/phase2a/kanten.jsonl)

**Backlog:** Dreieck-Basis auf Canvas-Mitte zentrieren (Bestandsänderung, eigener Plan).

## Worker und Zeichenzeit

Die App übergibt die Momentaufnahme einschließlich der geordneten Quellflächen. Der Worker lädt denselben Compiler mit dem Versionsparameter des App-Skripts. Die Suche, ihre Budgets und die Klassifikation sind gemeinsam implementiert. Die aktive Berechnung meldet Phasen. Abbruch, neue Eingaben, Ausschalten oder Morph-Pause beenden den alten Auftrag. Nur der aktuelle Worker darf sein vollständiges Ergebnis übernehmen. Während der Berechnung bleibt die letzte angewendete Ebene für Canvas und Export erhalten. Beim Laden einer Sitzung bleibt eine kopierte Ebene ohne ihre berechneten Füllpolygone bis zur Wiederherstellung geparkt. `settings.truchet.quarterSize` trägt beim Dreieck n. Sitzungs- und Exportformat behalten ihre Version und Feldnamen. Der Fallback bei fehlendem Worker, Startfehler oder `file://` zeigt den synchronen Lauf in der Leiste an.

Chrome 158.0.8127.37. Die Long-Tasks-API meldet Hauptthread-Aufgaben ab 50 ms. Zusätzlich lief ein 16-ms-Timer vom Absenden bis nach der Übernahme. Die Messung im aktiven Tab trennt den synchronen Vergleichslauf durch eine eigene Browser-Aufgabe von der Worker-Messung.

| Fall | Synchron vorher | Längster UI-Block mit Worker | Größte Timer-Verspätung |
|---|---:|---:|---:|
| Hex Lage 1, pg_a0, frei, Seed 5, n = 2 | 8.901 ms | unter 50 ms | 29 ms |
| Hex Lage 1, pg_a0, frei, Seed 5, n = 4 | 877 ms | 92 ms | 87 ms |
| Quadrat 65k, p4, frei, Seed 5, 2 × 2 | separat als Referenz gerechnet | unter 50 ms | 2,5 ms |
| Dreieck Kantenmotiv p6m, n = 8 | separat als Referenz gerechnet | 128 ms | isolierter Zeichenlauf 86,9 ms |

Im zusätzlichen isolierten Zeichenlauf benötigte Hex bei n = 2 und 4 jeweils 38,4 und 107 ms. Beim Quadrat waren es 12,7 ms. [Zeichenzeiten](../tools/truchet/nachweise/i-t4a/phase2a/zeichenlauf.txt)

Die Abbruch-, Morph-, Export-, Seedwechsel-, Größenwechsel-, Fallback- und Sitzungsprüfungen in der App bestanden. Ein früherer Browserlauf hatte für n = 8 eine veraltete, unversioniert importierte Workerquelle geladen. Mit identischem Versionsparameter bestätigte der Vergleich für n = 1, 2, 4 und 8 jeweils denselben Status und ein bytegleiches SVG. [Worker-Protokoll](../tools/truchet/nachweise/i-t4a/phase2a/worker-abnahme.jsonl) · [Dreieck-Blockmessung](../tools/truchet/nachweise/i-t4a/phase2a/dreieck-blockzeit-final.json) · [Sitzung und Stepper](../tools/truchet/nachweise/i-t4a/phase2a/dreieck-ui-final.json)

Das Auslieferungsskript `die-welt-der-formen/tools/sync-studio.sh` erfasst im Include-Muster (Zeile 38) alle Dateien direkt unter `core/` mit Endung .js oder .mjs. Der neue Worker fällt unter dieses Muster. Die URL wird relativ zum tatsächlich geladenen Skript aufgelöst. Die Generator-App registriert keinen eigenen Service Worker und hat keine Worker-Dateiliste im Manifest. Die Prüfung deckt das lokale HTTP-Setup ab. Serverseitig gesetzte CSP-Header eines Produktionshosts wurden nicht geprüft. Bei einer Startsperre greift der geprüfte synchrone Ersatzpfad.

## Canvas, Export und Bestand

Der einzige Renderer-Anschluss liegt in `tileHex()` und betrifft nur die unabhängige verwaltete Hex-Ebene. Die Hüllbox umfasst alle Linien- und Füllknoten. Strichbreite einschließlich Linienenden sowie drei zusätzliche Gerätepixel gehen in die Grenze ein. Die tatsächliche Zielgröße und die Canvas-Transformation liefern den sichtbaren Bereich. Bei Warp, Rotation, unbekannten Effekten, Sammlern oder geteilten Knotenarrays verwendet die App den vollständigen Zeichenpfad. SVG sammelt weiterhin alle Pfade.

Alle 32 Kombinationen aus Lage, Größe (1, 2, 4, 8), zwei Basisgrößen bzw. Offsetstellungen und DPR 1/2 ergaben identische RGBA-Pixel, PNG-Frame-Bytes und SVG-Bytes. Vier weitere Vergleiche mit exakt auf den Canvas-Rand gelegter Zellkante und 8 px Strichbreite bestanden. Für Größe 8 wurde ein kleines geschlossenes Testmotiv innerhalb des Geometriebudgets verwendet. Zwei echte PNG-Downloads eines interpolierten Timeline-Frames bei DPR 2 hatten denselben SHA-256 `c528cf765d6c5586c475964cbe7826e67fe23303a10091203b94acfe9a5aafb4`. [Canvas-Vergleiche](../tools/truchet/nachweise/i-t4a/phase2a/culling-final.jsonl) · [Randfälle](../tools/truchet/nachweise/i-t4a/phase2a/culling-rand.jsonl)

- **Quadrat:** Alle 2.016 I-T3-Datensätze und 336 Drehling-Datensätze stimmen mit Phase 1 überein, einschließlich beider SVG-Geometrien der Zeugen. Die 1.552 früheren Zeugen und die 186 freigegebenen Wechsel bleiben erhalten.
- **Hex:** Alle 2.016 Datensätze stimmen in sämtlichen gespeicherten Feldern mit `5bcc17b8` überein, einschließlich der SVG-Hashes für Gesamtbild und Beitrag. Die Verteilung bleibt 300 zentriert exakt, 822 zentriert mit Obergruppe, 816 Ausschlüsse und 78 Suchlimits. [Vergleich](../tools/truchet/nachweise/i-t4a/phase2a/hex-vergleich.json)
- **Truchet aus:** 60/60 PNG-Hashes stimmen mit der Referenzmessung auf `114a100a` überein. Das SVG hat bytegleich 48.552 Bytes. Die Haarlinienprobe hat 0/127 abweichende Zeilen. [PNG-Hashes](../tools/truchet/nachweise/i-t4a/phase2a/pngs-aus.json) · [SVG](../tools/truchet/nachweise/i-t4a/phase2a/off-svg.log) · [Haarlinien](../tools/truchet/nachweise/i-t4a/phase2a/haarlinien.json)

## Originalprüfungen und freigegebene Konflikte

`node --test tools/truchet/*.test.cjs` meldete 26 bestandene und vier rote Prüfungen. Die vier roten Assertions und der separate historische Browserlauf sind unten einzeln aufgeführt. Die Testdateien, Pins und Goldens des Ausgangsstands wurden byteweise über Git verglichen. [Wörtliche Assertion-Ausgaben](../tools/truchet/nachweise/i-t4a/phase2a/schutz-und-funktion.txt)

| Originalprüfung | Assertion und Befund |
|---|---|
| I-T1, Pfadliste | Die historische Liste erlaubt die neuen Phase-2a-Pfade nicht. `deepEqual` erhält zusätzliche Pfade. |
| I-T1, Renderer-Bytevergleich | `core/tiling.js` unterscheidet sich von der I-T1-Basis. |
| I-T2, Renderer-Hunks, Zeile 14 | Die erwartete Liste enthält ausschließlich die beiden Flächen-Hunks. Hinzu kommen die freigegebenen Hunks in `tileHex()`. Die separate Prüfung der übrigen Bestandsdateien besteht nach Vormerken des Workers. Vor dem Vormerken meldete deren Prüfung auf unversionierte Core-Dateien den Worker. |
| I-T4a, Renderer-Hunks, Zeile 13 | Dieselben zusätzlichen Hunks verletzen die feste Hunkliste. Die alte Pfadliste erlaubt außerdem keine neue produktive Workerdatei. Vor dem Rendereranschluss scheiterte die Prüfung in Zeile 21 ausdrücklich an `core/truchet-worker.js`. |
| Historischer Hex-Browsertest, Zeile 79 | `assert.ok(r.clean&&r.basis)` erhält weiterhin false. [Originalausgabe](../tools/truchet/nachweise/i-t4a/phase2a/hex-original.txt) |

### Guard-Ausgaben und wörtlicher Renderer-Diff

```text
guard: changes against 114a100a: FAIL
  changed:   core/tiling.js
  changed:   core/truchet-worker.js
  changed:   core/truchet.js
```

```text
guard: changes against b3651870: FAIL
  changed:   core/session-apply.js
  changed:   core/session.js
  changed:   core/tiling.js
  changed:   core/truchet-worker.js
  changed:   core/truchet.js
```

```diff
diff --git a/core/tiling.js b/core/tiling.js
index a0fd2106..41d9bc3e 100644
--- a/core/tiling.js
+++ b/core/tiling.js
@@ -614,9 +614,18 @@ function tileHex(cellFaces, layerCellFaces, override) {
     const v1 = { x: c2.x - c0.x, y: c2.y - c0.y };
     const v2 = { x: c4.x - c0.x, y: c4.y - c0.y };
     const b = latticeIJBounds(v1, v2, ctr, coveredRectCorners(), 3);
+    // Nur der unabhängige Canvas-Pass der aktuell verwalteten Hex-Truchet-Ebene.
+    const managed = override && typeof Truchet !== 'undefined' && Truchet.state?.layer;
+    const outside = managed?.isTruchet === true && managed.shape === 'hex' && override.shape === 'hex' &&
+        managed.connections === connSet && managed.nodes === nodeArr && managed.outerCorners === override.outerCorners &&
+        !additionalLayers.some(l => l !== managed && (l._morphNodes || l.nodes) === nodeArr) &&
+        !rotationDeg && symmetryModeOverride === 'none' && !activeNetWarp && curveType.kind === 'straight' &&
+        !segmentCollector && !svgPathCollector && typeof drawingContext !== 'undefined' &&
+        Truchet.hexCanvasBounds(drawingContext, centroid, nodeArr, cellFaces, lineStyle.weight);
     for (let i = b.iMin; i <= b.iMax; i++) {
         for (let j = b.jMin; j <= b.jMax; j++) {
             const tileC = { x: ctr.x + i * v1.x + j * v2.x + layerOffsetX, y: ctr.y + i * v1.y + j * v2.y + layerOffsetY };
+            if (outside && outside(tileC)) continue;
             if (cellFaces) drawFaceFillsAtTile(cellFaces, tileC, false);
             drawShapeCell(connSet, tileC, false, nodeArr, rotationDeg, mirrorAxisOverride, shapeOverride, symmetryModeOverride);
             if (!override) drawAdditionalLayers(tileC, false, layerCellFaces);
```
