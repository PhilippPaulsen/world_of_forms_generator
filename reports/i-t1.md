# I-T1 · Integrationsbericht

**Prüfbasis für Plan, Guard, Dateivergleich und Funktionskörper:** `b3651870b19b1bbf671f938ff60ba127f8db8c5e` (Merge Task 184). Der Feature-Branch wurde vor der ersten Änderung auf diese Basis gesetzt. Die vier geplanten Commits umfassen den App-Compiler für echte Motive, Ebenenverwaltung und Session, die Bedienung unter dem Canvas sowie Browserabnahme und Bericht.

## Ergebnis der Abnahme

Die bestehende App erzeugt aus der aktiven Grundform eine verwaltete Truchet-Ebene. Im Browser durchliefen Quadrat, Hex und Dreieck alle **19 Gruppenpositionen**. Nach der Rückkehr zum ursprünglichen Seed stimmten die Pixel an jeder Position überein. Bei aktivem Morph bleiben Gruppe und Seed editierbar, das Truchet-Ergebnis pausiert sichtbar. Field-Netz, Flächenfarben, Session-Rundlauf und echte PNG-/SVG-Downloads wurden in Chrome 158.0.8127.37 geprüft. [Browsermessungen](../tools/truchet/nachweise/browser-layout.json)

| Prüfung | Abschlussstand |
|---|---|
| 199 unveränderte Bestandssuiten | 186 PASS, acht mit jeweils genau einer freigegebenen Assertion, fünf mit freigegebenem Archiv-ENOENT |
| Fünf Archiv-Zusatzläufe | 162/162, identisch zur Kontrolle auf der Prüfbasis |
| I-T1 mit Node | 9/9, einschließlich Compiler, Session, Pfadliste und geschützter Funktionskörper |
| Segment-Goldens und Aus-Pfad | 30/30 Segmentfolgen, 60/60 byteidentische PNGs im relativen Vergleich |
| Original-Guard gegen `b3651870` | Erwarteter FAIL ausschließlich für `core/session.js`, `core/session-apply.js` und `core/truchet.js` |
| Drei abschließende Farbtests | Vererbung 20/20, Vererbung über computeCellFaces 29/29, Farbverteilung 13/13 |

**Probe-Merge.** Der Vergleichsbranch `main` steht auf `b3651870` und ist Vorfahr des Features. Abnahmekriterium für den abschließenden Versuch im separaten Checkout: `git merge --no-ff --no-commit feature/truchet-ui` liefert einen Index ohne Konfliktpfade. Die Index-Blobs für `core/session.js` und `core/session-apply.js` entsprechen dem Feature einschließlich Auto-Fill. Nach `git merge --abort` muss der Checkout sauber auf `b3651870` stehen. Das Protokoll mit den geprüften Commit- und Blob-IDs liegt bei den lokalen Abnahmebelegen. [Probe-Merge](../../i-t1-pixelbelege/probe-merge.md)

Die Tabelle der historischen Pins führt jede freigegebene Abweichung einzeln auf. Die späteren Abschnitte dokumentieren die jeweiligen Zwischenstände. Die beiden Aufnahmen der endgültigen Leiste stehen im Abschnitt „Browserabnahme vor dem Commit“. [Desktop](../tools/truchet/nachweise/abnahme-desktop.png) · [Telefon](../tools/truchet/nachweise/abnahme-phone.png)

## Bestand vor Schritt 1

- `bash tools/guard.sh b3651870` ergibt PASS. Der Vergleich umfasst den neuen Auto-Fill-Stand, einschließlich der Änderungen in `drawTessellation()`, der Session-Felder und der Task-184-Zeilen in `applyTimelineFrame()`. Für die spätere I-T1-Abnahme zählt der vollständige Funktionskörper dieser Basis.
- Der Originalexporter aus dieser Prüfbasis lieferte für `4*1/6* 43e+97e+98i+99c` **61 Knoten und 217 Flächen**, für `2*2/6* 65a+75l+77c` **43 Knoten und 46 Flächen**. Die Messung verwendete die exportierten Motivkanten und die interne Symmetrie der P-T-Referenzen, Auto-Fill in der Voreinstellung.
- Pixel-Goldens: Nach einem Aufwärmdurchlauf von `measureOffPath({})` stimmt im lokalen Chrome bei 600 × 600 Canvas-Pixeln **keines der 30** PNG-Daten-URL-Prüfergebnisse mit der historischen Chromium-Referenz überein. Derselbe Test auf `82490024` liefert in allen 30 Fällen exakt denselben Wert wie auf `b3651870`. Die Abweichung zur historischen Testumgebung bestand bereits vor Auto-Fill. Die Golden-Dateien wurden nur gelesen.

- Geometrie-Goldens: 30/30 unterscheidbare Segmentfolgen stimmen mit OFF_GOLDEN überein. Die zugehörige Morph-Testsuite besteht mit 81/81 Prüfungen. Beide kompilierten Hex-Ebenen lieferten auch über das originale computeLayerCellFaces() 217 bzw. 46 Flächen.

## Aktiver Morph

Der Test lädt die echte App und verwendet zwei Quadrat-Ebenen als gültiges lineares Morph-Paar. Eine dritte Ebene stammt aus dem P-T-Compiler (Quadrat, p4g, Seed 17, Ordnung 8). Die Messung vergleicht die vom echten Canvas kodierten PNGs vor und nach dem Hinzufügen der Ebene. Gleiche PNG-Daten bedeuten gleiche Pixel.

| Zeichenweg | Ohne dritte Ebene | Mit dritter Ebene |
|---|---|---|
| Morph aktiv, Status ok | b164b6095187 | b164b6095187 |
| Standard, Morph aus | 973b6b5ffdab | 90b5c0c82310 |

Die Werte sind Präfixe des SHA-256 der Canvas-PNG-Daten-URL. Der Vergleich auf `82490024` liefert dieselben vier Werte. Bei gültigem Morph beendet `core/tiling.js:drawTessellation()` den Aufruf direkt nach `spatialMorphTryDraw()`. Der Standardpfad für zusätzliche Ebenen wird dann übersprungen. Ohne festes Timeline-Paar kann eine gewöhnliche zusätzliche Ebene außerdem in die automatische Morph-Keyframe-Auswahl gelangen.

| Aktiver Morph mit zusätzlicher Ebene | Standardzeichnung mit derselben Ebene |
|---|---|
| ![Morph-Canvas](../tools/truchet/nachweise/basis-morph-mit-ebene.png) | ![Standard-Canvas](../tools/truchet/nachweise/basis-standard-mit-ebene.png) |

## Freigegebene Morph-Pause

Morph hat Vorrang. Bei aktivem Morph hält Truchet das Ergebnis zurück, behält seine Position in der Ebenenliste und kennzeichnet die Pause in Button und Leiste auf Deutsch und Englisch. Änderungen am Seed und an der Gruppe werden für die Rückkehr gespeichert. Für die Abnahme gehören dazu ein Session-Rundlauf mit beiden Funktionen aktiv und ein Pixelvergleich nach der Rückkehr zum ursprünglichen Seed.

**Backlog für gleichzeitige Darstellung.** Dafür müsste ein eigener Ebenendurchgang nach erfolgreichem Morph in core/tiling.js genehmigt werden. In core/spatial-morph-render.js müsste die generierte Ebene bei der automatischen Keyframe-Auswahl ausgeschlossen werden. Zu prüfen wären die Reihenfolge von Füllungen und Linien sowie gemeinsame Warp- und Exportkoordinaten.

## Offener Bestandsbefund: historische PNG-Hashes 0/30 im lokalen Chrome

Browser der I-T1-Abnahme: **Chrome/158.0.8127.37**. Der lokale Chrome-Vergleich gegen die historischen PNG-Hashes ergibt sowohl bei DPR 1 als auch bei DPR 2 **0/30 Treffer**. Beispiel `corpus-0`: Referenz `6da32fae:335674`, lokal bei DPR 1 `3c5343cd:133522`, bei DPR 2 `47e3d1bb:346850`. Zwischen Vorgänger- und Prüfbasis waren bei DPR 1 **30/30** Werte identisch. Die Referenzdatei benennt die ursprüngliche Chromium-Umgebung und die Abhängigkeit der PNG-Hashes von Browser und Display. Die genaue Ursache der Abweichung zur historischen Aufnahme ist offen.

Zwischenstand vor dem ersten Commit: Die Feature-Implementierung wurde gemäß der damaligen Abbruchregel angehalten. Die laufenden Bestandsprüfungen wurden beendet. Im L3-Protokoll waren 25 Dateien erfolgreich und 0 fehlgeschlagen, im parallelen L2-Protokoll 45 erfolgreich und 0 fehlgeschlagen. Beide Läufe überschneiden sich. Ein Gesamt-PASS liegt nicht vor.

## Erwartete Konflikte historischer Pins

| Bestandstest | Assertion | Beleg gegenüber `b3651870` | Auslösende Datei |
|---|---|---|---|
| `tools/ui/test-confirm-dialog.js:54–55` | Leere Ausgabe von `git diff --stat main -- sketch.js core/` | Basis 12/12, Feature 11/12. Der Stat-Diff enthält genau drei Dateien (5, 3 und 338 betroffene Zeilen). | `core/session-apply.js`, `core/session.js`, `core/truchet.js` |
| `tools/presets/test-autofill.js:243–245`, Teil h | Nach Entfernen der Auto-Fill-Änderungen müssen sieben Dateien bytegleich zu 82490024 sein. | Writer ergänzt `s.truchet ? {truchet:s.truchet} : {}`; Reader ergänzt `settings.truchet = Truchet.validate(...)` bei vorhandenem Block. | `core/session.js` |
| derselbe Test, Zeile 243–245, dieselbe Assertion | Teil h meldet beide Session-Dateien in einer Prüfung. | Capture ergänzt `{ truchet: Truchet.state }`, Rollback `Truchet.rollback(c.truchet)`, Writer-Projektion `Truchet.sessionView(layers, timeline, activeLayer)` und Restore `Truchet.restore(st.truchet)`. Ein fehlender Block stellt den Ausgangszustand „Truchet aus“ her. | `core/session-apply.js` |
| `tools/anim/test-anim-png-driver.js:195` | Alle Pfade aus `git diff --name-only 53b07884 -- core/` müssen in der festen Liste stehen. | Basis 47/47, Feature 46/47. Im Vergleich zur grünen Basis wächst die geprüfte Menge von 12 auf 13 Pfade. Die einzige Mengendifferenz ist der rechts genannte Pfad. | `core/truchet.js` |
| `tools/anim/test-anim-svg-driver.js:171` | Alle Core-Pfade gegenüber `4e182dfb` müssen gelistet sein; zusätzlicher Bytevergleich für export.js. | Basis 40/40, Feature 39/40. Einziges zusätzliches Element im Pfadvergleich ist der rechts genannte Pfad. `core/export.js` ist bytegleich zur grünen Basis. | `core/truchet.js` |
| `tools/grid/test-ordnung12.js:40` | Bytevergleich mit Archiv `f3e461d3` | Original auf dem Feature: ENOENT. Zusatzlauf auf b3651870: 28/28. Zusatzlauf auf c264c921: 27/28. Zeile 60 meldete die zusätzliche Zahlentabelle. **Behoben durch Commit `c9d8e20f`** (28/28). | `core/truchet.js` |
| `tools/grid/test-lage-click.js:40` | Bytevergleich mit Archiv `087a9d2a` | Original auf dem Feature: ENOENT. Zusatzlauf auf b3651870: 49/49. Zusatzlauf auf c264c921: 49/49. Alle Assertions bestehen. | `core/truchet.js` |
| `tools/grid/test-name-display.js:41` | Bytevergleich mit Archiv `a0b8024e` | Original auf dem Feature: ENOENT. Zusatzlauf auf b3651870: 24/24. Zusatzlauf auf c264c921: 24/24. Alle Assertions bestehen. | `core/truchet.js` |
| `tools/grid/test-lage2-limits.js:44` | Bytevergleich mit Archiv `f67b3850` | Original auf dem Feature: ENOENT. Zusatzlauf auf b3651870: 35/35. Zusatzlauf auf c264c921: 34/35. Zeile 69 meldete die zusätzliche Zahlentabelle. **Behoben durch Commit `c9d8e20f`** (35/35). | `core/truchet.js` |
| `tools/grid/test-glossary.js:41` | Bytevergleich mit Archiv `255bcf35` | Original auf dem Feature: ENOENT. Zusatzlauf auf b3651870: 26/26. Zusatzlauf auf c264c921: 26/26. Alle Assertions bestehen. | `core/truchet.js` |
| `tools/ui/test-timeline-strip.js:511` | Die Zeitleiste muss direkt auf den Canvas-Container folgen. | Basis 147/147: Canvas → Zeitleiste → Ebenenleiste. Feature 146/147: Canvas → Truchet → Zeitleiste → Ebenenleiste. | `index.html`: Truchet-Leiste nach `#canvas-container`. |
| `tools/ui/test-phone-config.js:721` | Zählt Regeln in sieben Telefon-Abschnitten. | Basis 421/421, Feature 420/421. PAGE LAYOUT 39 → 44, die übrigen Abschnitte 11 / 4 / 9 / 33 / 3 / 28. Alle fünf neuen Regeln sind im Diff unter „Telefonregeln im vorhandenen Layoutblock“ aufgeführt. Bytevergleich aller übrigen Zeilen erfolgreich. | `style.css`: fünf Truchet-Regeln. |
| `tools/ui/test-number-input.js:121` | Exakte Liste aller input-IDs vom Typ number oder text. | Basis 55/55, Feature 54/55. Alle 15 bisherigen vollständigen input-Tags sind byteidentisch; einzige zusätzliche ID ist truchet-seed. | `index.html` |
| `tools/guard.sh b3651870` | sketch.js und core/ müssen zur Prüfbasis unverändert sein. | Basis PASS; Feature FAIL ausschließlich für die drei rechts genannten Pfade. Der I-T1-Schutztest besteht. | `core/truchet.js`, `core/session.js`, `core/session-apply.js` |
| `tools/ui/test-rail-groups.js:60` | Zahl der eindeutigen Buttons/Links in der Canvas-Zeile muss der Mitgliederzahl der Werkzeuggruppen entsprechen. | Basis 58/58, Feature 57/58. Alle 18 ursprünglichen IDs in derselben Reihenfolge, alle 22 IDs eindeutig. Ausschließlich die vier Buttons der Truchet-Leiste kommen hinzu. | `index.html`: truchet-toggle, truchet-prev, truchet-next, truchet-dice. |

Der unveränderte Auto-Fill-Test ergibt 52/52 auf der Prüfbasis und 51/52 im Feature-Worktree. Nur Teil h meldet die zwei genannten Dateien. Die zehn Ausgabe-Fingerprints bestehen einschließlich aller 13 Teilprüfungen.

<details><summary>Vollständiger Session-Diff gegen b3651870, ohne Kontextzeilen</summary>

```diff
diff --git a/core/session-apply.js b/core/session-apply.js
index ad2e4324..e323f91d 100644
--- a/core/session-apply.js
+++ b/core/session-apply.js
@@ -55,0 +56 @@ function captureSessionGlobals() {
+        ...(typeof Truchet === 'undefined' ? {} : { truchet: Truchet.state }),
@@ -63,0 +65 @@ function _restoreSessionGlobals(c) {
+    if (typeof Truchet !== 'undefined') Truchet.rollback(c.truchet);
@@ -133 +135 @@ function collectSessionState(symmetryUi, opts) {
-        additionalLayers: layers, timeline, activeLayer,
+        ...(typeof Truchet === 'undefined' ? { additionalLayers: layers, timeline, activeLayer } : Truchet.sessionView(layers, timeline, activeLayer)),
@@ -249,0 +252 @@ function applySessionSnapshot(snapshot, plan, hooks, opts) {
+        if (typeof Truchet !== 'undefined') Truchet.restore(st.truchet);
diff --git a/core/session.js b/core/session.js
index dfdadc1d..3e73cbbb 100644
--- a/core/session.js
+++ b/core/session.js
@@ -209 +209 @@ function buildSessionSnapshot(s, now) {
-        }, _snapMorph(s.spatialMorph), _snapLines(s.lineStyle), _snapExportName(s.exportName), s.baseAutoFill === true ? { autoFill: true } : {}),   // task 184: settings.autoFill, only when true
+        }, s.truchet ? {truchet:s.truchet} : {}, _snapMorph(s.spatialMorph), _snapLines(s.lineStyle), _snapExportName(s.exportName), s.baseAutoFill === true ? { autoFill: true } : {}),   // task 184: settings.autoFill, only when true
@@ -484,0 +485 @@ function validateSession(input, opts) {
+        if (st.truchet !== undefined && typeof Truchet !== 'undefined') settings.truchet = Truchet.validate(st.truchet, st.shape, layers, activeLayer, timeline);
```

</details>

## Freigegebener relativer Pixelvergleich

Die Vorher-Serie entstand auf b3651870 vor Schritt 1 im isolierten Chrome-Testprofil. Viewport 1200 × 900 CSS-Pixel, Canvas 600 × 600 CSS-Pixel, DPR 1 und 2. Nach je einem Aufwärmdurchlauf wurden die 30 echten Canvas-PNGs pro Pixeldichte und deren SHA-256 gespeichert. Alle 60 Dateien wurden anschließend gegen das Manifest geprüft. Die Bilddateien liegen als Arbeitsbelege außerhalb des Git-Worktrees. Der spätere Nachher-Lauf ist unter „SVG-Pfeile und erneuter Bildvergleich“ dokumentiert.

[Manifest mit allen 60 SHA-256-Werten](../../i-t1-pixelbelege/vorher/manifest.json)

| Szene | Vorher, DPR 1 | Vorher, DPR 2 |
|---|---|---|
| corpus-0 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-0.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-0.png) |
| corpus-10 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-10.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-10.png) |
| corpus-38 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-38.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-38.png) |
| corpus-63 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-63.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-63.png) |
| corpus-89 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-89.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-89.png) |
| corpus-119 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-119.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-119.png) |
| corpus-144 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-144.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-144.png) |
| corpus-172 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-172.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-172.png) |
| corpus-201 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-201.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-201.png) |
| corpus-230 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-230.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-230.png) |
| corpus-5 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-5.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-5.png) |
| corpus-100 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/corpus-100.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/corpus-100.png) |
| layers-offset | [PNG](../../i-t1-pixelbelege/vorher/dpr1/layers-offset.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/layers-offset.png) |
| layers-rotated | [PNG](../../i-t1-pixelbelege/vorher/dpr1/layers-rotated.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/layers-rotated.png) |
| layers-scaled | [PNG](../../i-t1-pixelbelege/vorher/dpr1/layers-scaled.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/layers-scaled.png) |
| layers-hex-on-square | [PNG](../../i-t1-pixelbelege/vorher/dpr1/layers-hex-on-square.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/layers-hex-on-square.png) |
| layers-two | [PNG](../../i-t1-pixelbelege/vorher/dpr1/layers-two.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/layers-two.png) |
| layers-triangle-on-hex | [PNG](../../i-t1-pixelbelege/vorher/dpr1/layers-triangle-on-hex.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/layers-triangle-on-hex.png) |
| timeline-2kf-start | [PNG](../../i-t1-pixelbelege/vorher/dpr1/timeline-2kf-start.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/timeline-2kf-start.png) |
| timeline-3kf-paused-05 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/timeline-3kf-paused-05.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/timeline-3kf-paused-05.png) |
| timeline-2kf-play-25 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/timeline-2kf-play-25.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/timeline-2kf-play-25.png) |
| timeline-2kf-play-50 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/timeline-2kf-play-50.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/timeline-2kf-play-50.png) |
| timeline-3kf-play-60 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/timeline-3kf-play-60.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/timeline-3kf-play-60.png) |
| timeline-3kf-play-90 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/timeline-3kf-play-90.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/timeline-3kf-play-90.png) |
| net-sin-field | [PNG](../../i-t1-pixelbelege/vorher/dpr1/net-sin-field.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/net-sin-field.png) |
| net-tiled | [PNG](../../i-t1-pixelbelege/vorher/dpr1/net-tiled.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/net-tiled.png) |
| net-geo | [PNG](../../i-t1-pixelbelege/vorher/dpr1/net-geo.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/net-geo.png) |
| curve-fold2 | [PNG](../../i-t1-pixelbelege/vorher/dpr1/curve-fold2.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/curve-fold2.png) |
| curve-fold1-sym | [PNG](../../i-t1-pixelbelege/vorher/dpr1/curve-fold1-sym.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/curve-fold1-sym.png) |
| free-seeded | [PNG](../../i-t1-pixelbelege/vorher/dpr1/free-seeded.png) | [PNG](../../i-t1-pixelbelege/vorher/dpr2/free-seeded.png) |

## Umsetzungsprotokoll nach Prüfschritt

1. Commit `34460999` ergänzt core/truchet.js und die Compilerprüfungen. Vier Node-Tests bestanden, darunter alle 19 Form-Gruppen-Kombinationen mit echten App-Gittern und beide vollständigen Hex-Referenzmotive. Der Compiler berücksichtigt die Lage, sucht die kleinste passende Ordnung und prüft Anschlüsse und App-Knoten-IDs.
2. Commit `c264c921` umfasst Session-Projektion, Validierung, Wiederherstellung und Parken der Ebene. Der Guard gegen b3651870 meldet genau core/truchet.js, core/session.js und core/session-apply.js. Für sketch.js ist der Diff leer.
3. Zu diesem Zeitpunkt waren UI-Integration, I-T1-Schutztest und Endabnahme offen. Schritt 3 folgte mit `34dd0edd`.

### Prüfung von Schritt 2 nach Freigabe des Auto-Fill-Pins

`node --test tools/truchet/*.test.cjs` besteht mit 6/6 Tests. Der neue Rundlauf prüft eine Ergebnisebene zwischen zwei Benutzerebenen. Während Morph aktiv ist, bleiben die ausgewählte Benutzerebene und die geparkte Geometrie erhalten. Die Session enthält angewandt p4/17 und ausstehend p4g/19. Nach Wiederherstellung und Beenden von Morph wird p4g/19 am ursprünglichen Index eingesetzt. Ein zweiter Test belegt Rollback nach einem absichtlichen Fehler im Finish-Hook und die Rückkehr zu „Truchet aus“ beim Laden einer alten Session.

### Schritt 3 · Stopp an fünf historischen Gittertests

Stand des Feature-Branches ist `c264c921`. Die fünf unveränderten Tests liefen sowohl im Feature-Worktree als auch in einem separaten Checkout von `b3651870`. Jeder Test listet die aktuellen Core-JavaScript-Dateien auf, nimmt bekannte Ausnahmen heraus und liest die übrigen Dateien zum Bytevergleich aus einem eigenen historischen Git-Archiv. In allen fünf Archiven fehlt `core/truchet.js`, bestätigt mit `git ls-tree -r --name-only <Archiv-Commit> -- core/truchet.js`.

| Bestandstest und Vergleichszeile | Archiv-Commit des Tests | Auf b3651870 | Auf c264c921 |
|---|---|---:|---|
| `tools/grid/test-ordnung12.js:40` | `f3e461d3` | 28/28 | ENOENT beim Lesen von `core/truchet.js` |
| `tools/grid/test-lage-click.js:40` | `087a9d2a` | 49/49 | derselbe Lesefehler |
| `tools/grid/test-name-display.js:41` | `a0b8024e` | 24/24 | derselbe Lesefehler |
| `tools/grid/test-lage2-limits.js:44` | `f67b3850` | 35/35 | derselbe Lesefehler |
| `tools/grid/test-glossary.js:41` | `255bcf35` | 26/26 | derselbe Lesefehler |

Alle fünf Feature-Prozesse endeten mit Exitcode 1 beim Aufruf von `same('core/' + f)`. Nachfolgende Assertions wurden auf dem Feature-Stand nicht ausgeführt. Bei den Originaltests beziehen sich die 162 bestandenen Einzelprüfungen auf den Basis-Checkout. Der Git-Diff gegen b3651870 ist für die fünf Testdateien leer.

Die Implementierung ruht vor der ersten UI-Änderung. Browserabnahme, Nachher-Pixelvergleich und der verworfene Probe-Merge gegen den dann aktuellen main sind offen.

### Kontrollierter Zusatzlauf der fünf Gittertests

Derselbe [Wrapper](../tools/truchet/archivvergleich.cjs) lief mit dem jeweiligen Checkout als Arbeitsverzeichnis. Er prüft den gesamten Originaltest gegen `git show b3651870:<Testpfad>` und verlangt genau ein Vorkommen des Archivvergleichs. Im Speicher setzt er vor `.every(f => same('core/' + f))` ausschließlich `.filter(f => f !== 'truchet.js')`. Die Originaltests, Archive, Baselines und Goldens blieben unverändert. Beide Zusatzläufe erreichten in jeder Datei die volle Anzahl an Prüfungen.

Die Kontrolle besteht mit 162/162. Im Feature bestehen 160/162. Zwei Assertions außerhalb des Archivvergleichs durchsuchen den aktuellen Quelltext nach Zahlentabellen in der Form `{triangle:…,square:…,hex:…}`. Beide erwarten ausschließlich die Tabellen für die Gittergrenzen aus core/forms.js. Die übereinstimmende tatsächliche Trefferliste lautet:

```text
core/forms.js { triangle: 12, square: 12, hex: 9 }
core/forms.js { triangle: 13, square: 13, hex: 12 }
core/truchet.js {triangle:3,square:4,hex:6}
```

Der dritte Treffer stammt aus `states(asset)`, core/truchet.js:83. Er legt die Zahl der Rotationen fest. Die unmittelbar vorherige Zeile bestimmt mit `verts = corners(shape,n)` bereits die Ecken desselben regelmäßigen Polygons. Die Korrektur kann daher `K = verts.length` verwenden. Das war der Stand auf c264c921 vor der Nachbesserung.

### Nachbesserung c9d8e20f

Wiederholung mit demselben Wrapper in Tabellenreihenfolge: 28/28, 49/49, 24/24, 35/35, 26/26. Die vier Compilerprüfungen und beide Truchet-Sessionprüfungen bestehen, ebenso alle zehn Bestandssuiten unter tools/session. Der separate Rotationstest prüft die Rotationsindizes mit und ohne Spiegelung für alle 19 Form-Gruppen-Kombinationen. Dreieck, Quadrat und Hex liefern weiterhin 3, 4 und 6 Rotationen.

### Schritt 3 · UI-Arbeitsstand und Abbruch vor dem Commit

Der Arbeitsstand ergänzt die drei Ebenenansichten um den Truchet-Button, die Leiste unter dem Canvas, Gruppen- und Seedbedienung, Pausenanzeige, Budgetanzeige und die gesperrte Ergebniszeile. Diese Änderungen sind uncommittet. Der Bytevergleich für sketch.js und die geschützten Renderer gegen b3651870 ergibt einen leeren Diff.

Die unveränderten UI-Tests zeigen fünf neue Abweichungen. Jeder betroffene Test wurde auch auf b3651870 ausgeführt.

| Test und Zeile | b3651870 | UI-Arbeitsstand | Ursache |
|---|---:|---:|---|
| `tools/ui/test-layer-table.js:451` | 164/164 | 163/164 | Der Test liest das Markup von canvas-row bis main-container und erwartet den Abschluss der Ebenenansichten am Ende dieses Ausschnitts. Die neue Leiste steht dazwischen. |
| `tools/ui/test-morph-view.js:320` | 98/98 | 97/98 | Die Truchet-Regeln stehen hinter dem Morph-Abschnitt in style.css und werden dessen Selektoren zugerechnet. |
| `tools/ui/test-phone-config.js:773,843` | 421/421 | 419/421 | Derselbe CSS-Ort ergibt 29 statt 18 Regeln im Morph-Abschnitt und zusätzliche Selektoren außerhalb seines Namensbereichs. |
| `tools/ui/test-i18n.js:140` | 56/56 | 55/56 | Die dynamische Verkettung in UI.t wird als wörtlicher Wörterbuchschlüssel `truchet.` gelesen. |

Zur Korrektur im UI-Arbeitsstand kann die Leiste an den Anfang von main-container, der Truchet-CSS-Abschnitt vor die geschützte CSS-Region und jeder übersetzbare Text an einen vollständigen, statischen Wörterbuchschlüssel gebunden werden. Dafür ist keine Ausnahme an Schutzdateien oder Tests erforderlich. Browserabnahme, relativer Nachher-Pixelvergleich und Probe-Merge stehen aus.

### Schritt 3 · Prüfung der korrigierten Leistenposition im Browser

Die Leiste ist das erste Kind von `.main-container`. Der Truchet-CSS-Block steht vor den Phone- und Morph-Abschnitten. Wird allein dieser neue Block für den Dateivergleich ausgeklammert, ist style.css bytegleich zu b3651870. Jeder der zwölf neuen Selektoren verlangt eine Truchet-ID, eine Truchet-Klasse oder die verwaltete Truchet-Zeile. Damit erreicht keine der neuen Deklarationen ein bereits auf der Basis vorhandenes Bedienelement. Beschriftungen, Statusmeldungen, Seed und Buttonnamen haben einzeln ausgeschriebene DE/EN-Schlüssel.

**Prüfläufe.** Layer Table 164/164, Morph View 98/98, Phone Config 421/421, i18n 56/56. Archiv-Zusatzlauf 162/162. Alle vier Compilerprüfungen, beide Truchet-Sessionprüfungen und der Vergleich der Rotationszahlen für die 19 Kombinationen bestehen. Alle zehn Bestandssuiten unter tools/session bestehen. Die sechs weiteren wiederholten UI-Suiten bestehen (34, 58, 25, 39, 588 und 47 Prüfungen). Die vier bereits freigegebenen Pins zeigen ihre dokumentierten Einzelfehler.

**Browser.** Installierter Chrome/158.0.8127.37, separates Testprofil, deutsche Oberfläche im erweiterten Modus. Die App zeigt ein Quadrat-Motiv. Der sichtbare Desktop-Truchet-Button öffnete die Leiste, deren Schalter die Ebene aktivierte. Die Telefonmessung verwendet denselben aktiven App-Zustand nach Wechsel des Viewports, mit Touchemulation. Auf beiden Größen sind Gruppe p1, Seed 0 und die Ergebnisebene in additionalLayers bestätigt. Die Koordinaten sind CSS-Pixel ab der oberen Viewportkante.

| Ansicht | Viewport, Pixeldichte | Canvas-Unterkante | Truchet-Leiste | Ergebnis |
|---|---|---:|---|---|
| Desktop | 1200 × 900, DPR 1 | 688 | Oberkante 740, Größe 560 × 67 | Sichtbar. Im Abstand von 52 px liegt die Zeitleiste bei y = 696–732. |
| Telefon | 390 × 844, DPR 2 | 406 | 0 Layoutrechtecke, Größe 0 × 0 | Der offene Zustand bleibt erhalten. Die bestehende Regel für html.ph blendet den gesamten main-container aus. |

![Desktop mit aktiver Truchet-Leiste unter der Zeitleiste](../tools/truchet/nachweise/position-desktop.png)

![Telefon mit aktivem Truchet und ausgeblendeter Leiste](../tools/truchet/nachweise/position-telefon.png)

Die geforderte direkte Position unter dem Canvas ist an diesem Einhängepunkt auf beiden Viewports verfehlt. Gemäß Abbruchbedingung endet der Versuch vor Commit 3. Der Commitstand ist c9d8e20f. Der 60-Bilder-Nachhervergleich und der Probe-Merge gehören zur ausstehenden Endabnahme.

### Schritt 3 · Konflikt am Einbauort in der Canvas-Zeile

Im Arbeitsstand steht die Truchet-Leiste als direktes Geschwisterelement zwischen Canvas-Container und Zeitleiste. Die Prüfung erfolgte vor weiteren Layoutänderungen. Aus den direkten Kindern von `.canvas-row` ergibt sich folgende Reihenfolge.

| Stand | Reihenfolge der ersten Elemente | Unveränderter Timeline-Test |
|---|---|---:|
| Prüfbasis `b3651870` | canvas-container → timeline-strip → layer-strip | 147/147 |
| Feature-Arbeitsstand auf `c9d8e20f` | canvas-container → truchet-bar → timeline-strip → layer-strip | 146/147 |

Die einzige fehlgeschlagene Assertion steht in `tools/ui/test-timeline-strip.js:511`. Sie verlangt die unmittelbare Nachbarschaft von Canvas-Container und Timeline im Markup. Der SHA-256 der gesamten Testdatei ist auf beiden Ständen `dd18a9edb2728c427467f1627172bebc2b4734bab8ff3344b8d52d76fadef8f1`. Dies ist ein neuer, bislang nicht freigegebener Konflikt.

Die parallel gestarteten Wiederholungsläufe ergaben Layer Table 164/164, Morph View 98/98, Phone Config 421/421 und i18n 56/56. Die fünf Archiv-Zusatzläufe bestanden mit 28/28, 49/49, 24/24, 35/35 und 26/26 (zusammen 162/162). Die vier Compilerprüfungen, die beiden Truchet-Sessionprüfungen, der Rotationsvergleich und sämtliche zehn bestehenden Session-Suiten bestanden.

Die Arbeit wurde gemäß Abbruchbedingung vor Commit 3 angehalten. Für diesen neuen Einbauort stehen Browsermessungen und Screenshots, die Exportprüfung, der relative Nachher-Vergleich und der Probe-Merge aus. Die Aufnahmen im vorherigen Abschnitt dokumentieren ausschließlich den früheren Einbauort in main-container.

### Schritt 3 · Nachweis des Aus-Zustands und neuer Stopp im Telefon-Test

Der unveränderte Timeline-Test liefert auf b3651870 147/147 und auf dem Feature 146/147. Ausschließlich die freigegebene Nachbarschaftsprüfung in Zeile 511 meldet FAIL. Die DOM-Reihenfolge und die auslösende Änderung stehen in der Tabelle „Erwartete Konflikte historischer Pins“.

**Pixelvergleich bei ausgeschaltetem Truchet.** Chrome/158.0.8127.37, Testviewport 1200 × 900, 30 Szenen pro Pixeldichte. Die PNG-Bytes jeder Szene sind bei DPR 1 (30/30) und DPR 2 (30/30) identisch mit der Aufnahme vor Schritt 1 auf b3651870. Beide Bildserien wurden Datei für Datei gegen ihre SHA-256-Manifeste geprüft. [Vorher](../../i-t1-pixelbelege/vorher/manifest.json) · [Nachher](../../i-t1-pixelbelege/nachher/manifest.json).

Die separate DOM-Abfrage nach dem Bildlauf ergab Truchet aus, `display: none`, null Layoutrechtecke und 0 × 0 CSS-Pixel für die Leiste. In diesem Ansichtsmodus waren auch die erweiterten Timeline- und Ebenenansichten ausgeblendet. Die visuelle Reihenfolge bei eingeblendeten erweiterten Bedienelementen und die Messungen mit Truchet an sind deshalb weiterhin offen.

| Weiterer Bestandstest | Prüfbasis | Feature | Nachweis |
|---|---:|---:|---|
| `tools/ui/test-phone-config.js:317` | PASS | FAIL | Die neue Regel für den Umbruch mit sichtbarer Truchet-Leiste enthält `html.ph` vor der Markierung des Telefon-Layoutblocks. Dort verlangt die Prüfung null solche Selektoren. |
| `tools/ui/test-phone-config.js:760` | PASS | FAIL | Der neue Media-Block vor derselben Markierung erhöht die Zahl der Blöcke für höchstens 767 px von sechs auf sieben. |

Ergebnis beider Assertions zusammen: 421/421 auf b3651870, 419/421 im Arbeitsstand. Der Diff der Testdatei zur Prüfbasis ist leer. Layer Table 164/164, Morph View 98/98, i18n 56/56, Archiv-Zusatz 162/162 sowie alle sieben Truchet-Prüfungen und alle zehn Session-Suiten bestehen.

Die Implementierung ruht vor Commit 3 auf c9d8e20f. Die bei diesem Einbauort ausstehenden An-/Aus-Geometriemessungen, die Telefon-Bedienprobe mit Screenshot, die Prüfung der eigentlichen PNG-/SVG-Downloads und der Probe-Merge sind noch offen. Der Vergleich der Canvas-Bilder verwendet den Canvas-Snapshot und ist vom Download-Test getrennt.

### Schritt 3 · Telefonregeln im vorhandenen Layoutblock

Die fünf mobilen Truchet-Regeln stehen im bestehenden Abschnitt PAGE LAYOUT bei der Canvas-Zeile. Die Zielgröße folgt dem dort vorhandenen Token `--target` (48 CSS-Pixel). Der Abstand im Seed-Label verwendet den vorhandenen Abstandstoken. Der folgende Hunk ist der gesamte Diff innerhalb des Telefonblocks gegen b3651870.

```diff
@@ -1574,0 +1595,5 @@ a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible
+  html.ph .canvas-row:has(> #truchet-bar:not([hidden])) { flex-wrap: wrap; }
+  html.ph #truchet-bar .icon-btn, html.ph #truchet-seed { box-sizing: border-box; min-width: var(--target); min-height: var(--target); }
+  html.ph #truchet-bar .truchet-settings { flex: 1 1 auto; }
+  html.ph #truchet-bar label { display: inline-flex; align-items: center; gap: var(--sp-1); }
+  html.ph #truchet-seed { width: 11ch; }
```

Beim Bytevergleich vom Beginn des Telefonblocks bis zum Dateiende, unter Auslassung ausschließlich dieser fünf hinzugefügten Zeilen, ergibt sich auf beiden Ständen derselbe SHA-256: `91cb3090c4c0513afe3d813a28c95000b7c3199145add7d172054cb6892a1fcd`. Die vorhandenen Regeln behalten damit Reihenfolge und Inhalt. Die beiden bisherigen Assertions zum Geltungsbereich (Zeile 317) und zur Anzahl der Media-Blöcke (Zeile 760) bestehen.

| Unveränderter Test | b3651870 | Feature-Arbeitsstand | Einzige Abweichung |
|---|---:|---:|---|
| `tools/ui/test-phone-config.js:721` | 421/421 | 420/421 | Regelanzahl pro Abschnitt: erwartet 39 / 11 / 4 / 9 / 33 / 3 / 28, gemessen 44 / 11 / 4 / 9 / 33 / 3 / 28. Die Differenz im ersten Abschnitt entspricht exakt dem Hunk oben. |

Für die zusätzliche Regelzahl-Assertion liegt keine Freigabe vor. Schritt 3 wurde vor Commit und vor den neuen Browserprüfungen angehalten. Für diesen Stand fehlen die Messung im erweiterten Modus, der direkte Canvas-Vergleich an/aus, die Telefon-Bedienprobe mit Screenshot und die tatsächlichen PNG-/SVG-Downloads. Die bereits dokumentierten 60 Bildvergleiche gelten für den vorangegangenen Stand.

Die parallelen Wiederholungsläufe sind abgeschlossen. Layer Table 164/164, Morph View 98/98, i18n 56/56, Archiv-Zusatz 162/162 und Compiler 4/4. Auch der Rotationsvergleich, beide Truchet-Sessionprüfungen und alle zehn bestehenden Session-Suiten bestehen. Beim Timeline-Test sind 146/147 grün; nur die freigegebene Nachbarschaftsprüfung in Zeile 511 schlägt fehl.

### Schritt 3 · Browserabnahme vor dem Commit

Der Kontrolllauf zum freigegebenen Telefon-Pin ergibt 421/421 auf der Basis und 420/421 im Feature. Alle sechs Zählwerte nach PAGE LAYOUT stimmen überein. Der Test selbst und die 39 ursprünglichen Regeln sind byteidentisch zur Basis. Die fünf Einfügungen stehen im Diff oben.

Chrome/158.0.8127.37, deutsche Oberfläche, erweiterter Modus. Koordinaten und Abstände in CSS-Pixeln. Beide Screenshots zeigen die tatsächlich geöffnete Truchet-Leiste.

| Viewport | Canvas x/y, aus und an | Canvas CSS, aus und an | Canvas-Bitmap, aus und an | Leiste an: x/y, Größe, Abstand |
|---|---|---|---|---|
| Desktop 1200 × 900, DPR 1 | 320/128 | 560 × 560 | 600 × 600 | 320/700, 560 × 71, 12 px unter dem Canvas |
| Telefon 390 × 844, DPR 2 | 16/48 | 358 × 358 | 600 × 600 | 16/410, 358 × 179, 4 px unter dem Canvas |

Ausgeschaltet hat die Leiste auf beiden Geräten display none und 0 × 0 CSS-Pixel. Am Desktop folgt die sichtbare Zeitleiste ohne Truchet bei y=696 auf den Canvas, mit Truchet und den korrigierten Pfeiltasten bei y=775 auf die Leiste. Die Ebenentabelle bleibt rechts. Das Telefon verwendet die eigenen Werkzeuge und Unterbereiche des Telefonlayouts. Am ausgewählten Unterbereich Ebenen bleibt die Ebenenauswahl erreichbar. Die Leiste sitzt zwischen Canvas und Telefonwerkzeugen. Die Dokumentbreite bleibt in beiden Zuständen 390 px. An/Aus, beide Gruppenpfeile und Würfel messen jeweils 48 × 48 CSS-Pixel, das Seed-Feld 118,80 × 48. Im Touchlauf wurden vorwärts und rückwärts geschaltet, gewürfelt und der Seed 42 mit Enter übernommen.

| Desktop | Telefon |
|---|---|
| ![Truchet unter dem Desktop-Canvas](../tools/truchet/nachweise/abnahme-desktop.png) | ![Truchet unter dem Telefon-Canvas](../tools/truchet/nachweise/abnahme-phone.png) |

[Gemessene Rechtecke, Bedienflächen und Export-Hashes](../tools/truchet/nachweise/browser-layout.json).

Die Downloads entstanden mit aktiver Quadrat-Ebene p2 über den regulären Download-Dialog. Die dekodierten RGBA-Werte des 600 × 600 großen PNG stimmen vollständig mit dem Canvas bei ausgeblendetem Auswahlmarker überein. Die SVG hat die ViewBox 0 0 600 600, 3025 Pfade und 121 Polygone; vorhanden sind ausschließlich svg, rect, g, polygon und path. Keine Leistentexte oder DOM-Bedienelemente wurden exportiert. [PNG](../../i-t1-pixelbelege/export/truchet-p2.png) · [SVG](../../i-t1-pixelbelege/export/truchet-p2.svg).

Mit dem aktuellen CSS wurde der Aus-Pfad nochmals gegen alle 60 Aufnahmen auf b3651870 geprüft: 30/30 bei DPR 1 und 30/30 bei DPR 2 sind byteidentisch, einschließlich erfolgreicher SHA-256-Kontrolle.

### Schritt 4 · Browserbefunde und ausstehender Bestandspin

Schritt 3 wurde nach Vorlage der Messergebnisse als `34dd0edd` auf feature/truchet-ui committed.

Die echte Gruppensteuerung durchlief sieben Quadrat-, fünf Hex- und sieben Dreieckspositionen. Jede Position erzeugte eine verwaltete Ebene mit Verbindungen. Nach Seed 17 → 31 → 17 stimmte der Canvas-Hash bei allen 19 Positionen wieder exakt. Ausschalten stellte bei allen drei Grundformen das vorherige Bild her. Die drei getrennten Proben für Morph, Netz und Farbe ergaben:

- Mit zwei gültigen Morph-Ebenen blieben die Pixel in der Pause bei Gruppen- und Seed-Wechsel identisch. Ein echtes Neuladen stellte den gespeicherten Zustand p2/31, das geparkte Ergebnis p1/17 an Position 2 und die Auswahl 1 wieder her. Nach Rückkehr auf p1/17 und Abschalten von Morph war der Canvas-Hash wieder `2d5da0ef5222f43058dbdbc8bdfa46100af590507f4b73ed8308fb46a5ea830d`. [Screenshot der Pause](../tools/truchet/nachweise/abnahme-morph.png)
- Das Quadrat im Referenzszenario net-sin-field ließ sich mit einer aktiven Truchet-Ebene zeichnen. Im Renderer war das Field-Netz aktiv. [Screenshot mit Field](../tools/truchet/nachweise/abnahme-field.png)
- Vier Flächen eines Quadratmotivs wurden über den App-Farbspeicher mit #206090 belegt. Alle vier Flächen hatten nach p4/31, p4m/31 und erneut p4/17 diese RGB-Farbe. Bei ausgeschalteten Linien wurden im 600 × 600-Canvas an der Zellkante x=225 insgesamt 127 geeignete Zeilen untersucht. Die Referenzpixel lagen jeweils vier Pixel links und rechts. Im drei Pixel breiten Streifen um die Kante wichen 0/127 Zeilen ab. Die maximale Kanaldifferenz betrug 0. Dies ist eine Einzelmessung an einer pixelachsengerechten Kante. [Screenshot der Haarlinienmessung](../tools/truchet/nachweise/abnahme-haarlinien.png)

Die Ergebnisebene hat in der Ebenenliste eine deaktivierte Kennzeichnung und keine eigenen Bearbeitungs-, Sichtbarkeits-, Keyframe- oder Löschaktionen. So bleiben Quellmotiv, Seed und Gruppenauswahl die eindeutige Grundlage für die nächste Berechnung. Der Compiler liefert trailOps; die Standard-Farblogik verwendet ihre bestehenden Flächenspuren. Die explizite Bündelung gleitgespiegelter Spuren bleibt Integrationsarbeit. Der Diff-Auszug für sketch.js ist leer. Der Anschluss erfolgt über den bestehenden UI-Synchronisationsaufruf am Anfang von draw().

Der I-T1-Schutztest besteht (Pfadliste, geschützte Dateien, vollständiger Bytevergleich von sketch.js und gezielter Vergleich von draw und acht Timeline-Funktionen gegen b3651870). Das vorhandene Wort core/* in einem reinen Zeilenkommentar der Prüfbasis ist beim Test auf Blockkommentare berücksichtigt. Der unveränderte Guard meldet ausschließlich core/session-apply.js, core/session.js und core/truchet.js. Alle neun Node-Prüfungen unter tools/truchet bestehen.

**Neuer Stopp.** Der unveränderte Test `tools/ui/test-number-input.js:121` vergleicht die editierbaren Zahlen- und Textfelder in index.html mit einer festen Liste. Auf b3651870 bestehen 55/55, auf dem Feature 54/55. Die einzige Mengendifferenz ist `+ truchet-seed` (15 gelistete gegenüber 16 gefundenen Feldern). Enter übernimmt das Feld über valueAsNumber und Number.isSafeInteger. Der echte Telefonlauf bestätigte die Eingabe 42. Der Bestandstest blieb byteidentisch. Im Gesamtlauf wurden bis zum Stopp 48 von 199 Suites ausgeführt. Für die verbleibenden Suites, den Abschlusscommit und den abschließenden Probe-Merge steht die Abnahme aus.

### Schritt 4 · Seed-Eingabe und nächster Stopp im Gesamtlauf

Die Originalsuite test-number-input.js wurde auf beiden Ständen erneut ausgeführt. Nur Zeile 121 scheitert im Feature. Für alle 15 gemeinsamen IDs stimmen die vollständigen input-Tags einschließlich Typ und Attributen mit b3651870 überein. Einziger zusätzlicher Tag:

```html
<input id="truchet-seed" type="number" step="1" value="0">
```

Chrome/158.0.8127.37, erweitertes Quadrat-Motiv. Die Eingabe erfolgte über die Tastatur. Bis Enter blieben angewandter Seed und Canvas-Hash jeweils unverändert. Nach Enter wurden sichtbarer Feldwert, gespeicherter Seed, angewandter Ebenen-Seed und Canvas-PNG geprüft.

| Eingabe | Vorher | Feld und angewandter Seed nach Enter | Canvas gegenüber vorher |
|---|---:|---:|---|
| 42 | 0 | 42 | geändert |
| leer | 42 | 42 | byteidentisch |
| 2.5 | 42 | 42 | byteidentisch |
| 9007199254740992 | 42 | 42 | byteidentisch |
| −17 | 42 | −17 | geändert |

**Inzwischen freigegebener Konflikt.** `tools/ui/test-rail-groups.js:60` zählt alle Buttons und Links mit ID im HTML-Ausschnitt der Canvas-Zeile. Die Zahl muss der Summe der Einträge in den Werkzeuggruppen entsprechen und jede ID muss eindeutig sein. Auf b3651870 besteht der unveränderte Test mit 58/58, auf `34dd0edd` mit 57/58. Alle acht Werkzeuggruppen bestehen die Prüfung ihrer Mitglieder und Reihenfolge. Der Vergleich zeigt 18 identische ursprüngliche IDs in derselben Reihenfolge, keine doppelten IDs und ausschließlich die vier zusätzlichen Buttons `truchet-toggle`, `truchet-prev`, `truchet-next`, `truchet-dice`. Damit zählt der Test 22 Elemente bei 18 Gruppenmitgliedern.

Nach 48 bereits erledigten Suites liefen 11 weitere bis zum Stopp einschließlich der parallel begonnenen Prüfungen. Stand 59/199, 140 ausstehend. Kein weiterer offener Fehlschlag in diesen 59 Suites. Der Abschlusscommit und der verworfene Probe-Merge gegen den dann aktuellen main stehen aus.

### Schritt 4 · Gruppeninventar und Prüfung der Stepper-Symbole

Der Kontrolllauf von `test-rail-groups.js` bestätigt 58/58 auf `b3651870` und 57/58 auf `34dd0edd`. Nur Zeile 60 scheitert. Nach Herausnehmen der vier in der Konflikttabelle aufgeführten neuen IDs ergibt der Vergleich auf beiden Ständen dieselbe geordnete Folge:

```text
btn-undo, btn-redo, btn-random, btn-toggle-nodes, btn-toggle-lines, btn-toggle-faces,
btn-more-rail, btn-gallery, btn-farborgel, btn-paste-pattern, btn-info, btn-save,
btn-clear, btn-strategy-cyclic, btn-strategy-area, btn-strategy-symmetry,
btn-strategy-rings, btn-face-colors-reset
```

Die 22 IDs im Feature sind eindeutig. Die Testdatei ist gegenüber der Prüfbasis unverändert.

**Befund vor der freigegebenen Symbolkorrektur.** Der Einzellauf mit `node tools/ui/test-step-icons.js` ergibt auf `b3651870` 11/11 und auf `34dd0edd` 10/11. Die Assertion in Zeile 42 meldet genau zwei Treffer, `index.html:702` und `index.html:704`. Die Buttons `truchet-prev` und `truchet-next` enthalten die Textzeichen U+25C0 und U+25B6. Der Bestandstest prüft auf diese Zeichen, weil iOS sie als Emoji darstellen kann. Alle zehn weiteren Assertions bestehen und der Test ist byteidentisch zur Basis. Vorgeschlagene Korrektur: In den beiden Buttons die vorhandenen SVG-Chevrons der App verwenden und die zugänglichen Gruppennamen und Klickflächen beibehalten.

Stand beim Stopp einschließlich der bereits gestarteten Prüfungen: 67/199 Suiten ausgeführt, 132 offen. Der Abschlusscommit und der Probe-Merge stehen aus.

### Schritt 4 · SVG-Pfeile und erneuter Bildvergleich

Die Truchet-Gruppenwahl verwendet für beide Richtungen direkt `pairingStepIcon()` aus `sketch.js`. Im Browser sind die beiden SVG-Bäume identisch mit der Ausgabe dieses Helfers. Die SVGs sind 20 CSS-Pixel hoch, haben Strichstärke 2 und verwenden `currentColor`. Buttons und Namen blieben erhalten. Enter auf „Nächste Gruppe“ schaltete weiter und die Leertaste auf „Vorige Gruppe“ wieder zur Ausgangsgruppe. Nach dem Sprachwechsel meldete der DOM „Next group“ und „Previous group“. Beide Prüfungen liefen auf Desktop und Telefon.

Die beiden Desktop-Schaltflächen maßen vor der Korrektur 36 × 36 CSS-Pixel. Eine Mindestgröße nur für diese beiden IDs stellt die geforderten 44 × 44 her. Auf dem Telefon bleiben es 48 × 48. In Chrome 158.0.8127.37 blieben Canvas-Position, CSS-Größe und Bitmap beim Umschalten identisch. Die aktualisierten Screenshots oben zeigen die Leiste bei 1200 × 900, DPR 1, und bei 390 × 844, DPR 2. [Messprotokoll](../tools/truchet/nachweise/browser-layout.json)

Eine Unicode-Suche im HTML der Truchet-Leiste, in `ui-truchet.js` und in allen elf DE/EN-Einträgen mit Präfix `truchet.` ergab null Treffer für Nicht-ASCII-Zeichen mit den Eigenschaften `Emoji` oder `Extended_Pictographic`, den Emoji-Selektor U+FE0F und das Tastenkappenzeichen U+20E3. Der appweite Originaltest auf U+25C0 und U+25B6 prüft auch Escape-Schreibweisen.

| Wiederholung | Ergebnis |
|---|---|
| Step Icons, Layer Table, Morph View, i18n | 11/11, 164/164, 98/98, 56/56 |
| Phone Config, Rail Groups | 420/421 und 57/58, jeweils ausschließlich die freigegebene Zählabweichung |
| Ausgeschaltetes Truchet gegen die Vorher-Aufnahmen auf `b3651870` | 30/30 bei DPR 1 und 30/30 bei DPR 2, alle PNG-Bytes und SHA-256-Werte identisch |
