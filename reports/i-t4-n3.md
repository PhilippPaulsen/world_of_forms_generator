# I-T4 · N3 Zentrierung (Claude Code) — Abnahmebericht

Commit `e628952c` auf `feature/truchet-quarter` (Basis `2127185c`). Nicht gepusht, nicht gemergt. Dieser Bericht ersetzt `i-t4-n3-zwischenstand.md`.
Geändert: `core/truchet.js`, `core/tiling.js`, `core/export.js`, `sketch.js` (6 Hunks), `ui-truchet.js`, `ui-i18n.js`. Nicht angefasst: `core/forms.js`, Tests, Baselines, Goldens.

## 1 · Was N3 jetzt tut
- Bei aktivem Truchet liegt das gewählte Symmetrieelement in der Leinwandmitte. Vektor = Mitte − Anker, aus der zuletzt angewendeten Ergebnisebene (`Truchet.appliedViewShift()`, `null` bei Truchet aus, Morph-Pause oder Vektor 0).
- Zeichnen: `translate(+v)` / `translate(−v)` um den Block in `draw()`, ohne push/pop, auf allen Austrittspfaden zurückgenommen (`try/finally`).
- SVG: genau eine bedingte `<g transform="translate(x y)">` um die Kachelung, Rahmen außerhalb. SVG-Ausschnitt (`coveredRectCorners`, `hexCanvasBounds`) kennt den Vektor.
- Eingabe: eine Umrechnung in `pressAt()` nach der Grenzprüfung (`Truchet.viewToModel`). Trefferprüfung (`drawnHitNodes`) im Bildschirmraum. Vorschau-Seite der Alternativnetz-Konstruktion über `viewToModel`.
- Tooltip nennt den tatsächlich verwendeten Anker (Symmetrieelement oder Schwerpunkt der Ausgangsmasche).

## 2 · ⚠ Abweichung von deiner Dreieck-Regel (bitte bewusst bestätigen)
Umgesetzt ist nicht wörtlich „Ecke 0 der Ebene + Anker“, sondern **Schwerpunkt der Ebene + (u·(b−a)+v·(c−a))/12 mit den Ecken der Basismasche**.
- Grund: Die Drehprobe am Bild (126 Fälle, 60°/180°-Abgleich mit Offset-Suche) zeigt: Modell „Schwerpunkt + Basisvektoren“ → Restabweichung ≤ 1 px in **126/126**. Das WIP (Ebenenvektoren) → bis 14 px (Suchgrenze), nur 5/126 zentriert. „Ecke 0 + Anker“ passt nur, wenn n durch 3 teilbar ist (dann sind beide Formeln dieselbe Zahl); bei den übrigen n liegt es daneben.
- Gleichung: Schwerpunkt der Ebene = Ecke 0 + (4n/12)·(Summe der Basisvektoren). Für n = 3, 6 fällt das mit deiner Regel zusammen (Messpunkt p6, n = 3, Anker (−4,−4): y ≈ 39, Ecke 0 → 40).
- p1: Anker = Schwerpunkt der sichtbaren Ausgangsmasche, nicht [0,0]. Vektor bei Basisgröße 5: (0, −17,32) für n = 1 wie vorgegeben; weitere Größen (0, −10,83) und (0, −21,65) bei Basisgrößen 4 bzw. 8 (7 Fälle je Größe/n, alle `kind: centroid`).
- **Entscheidung Philipp/Planer: bestätigt.** Die Regel steht als Kommentar in `viewAnchor()` (reiner Kommentar, kein Verhaltenswechsel).
- Falls du trotzdem die wörtliche Regel willst, ist es eine Zeile in `viewAnchor()`; sie würde bei n ∉ {3,6} das Drehzentrum verfehlen.

## 3 · Nachweise
### 3.1 Truchet aus (Schutz)
- Mein 60er-Korpus (Quadrat/Hex/Dreieck × Motive × Lagen, PNG und SVG, Schutzstand `114a100a` gegen N3): **60/60 identisch**. Szenen: je Form 5 Motive/Größen, Storage pro Szene gelöscht, feste Verbindungen. Methode: Byte-Vergleich PNG, Textvergleich SVG. Das ist mein Korpus, nicht dein ursprünglicher; die Szenenliste steht in `tools/truchet/nachweise/` nicht, nur in meinem Skript (Scratchpad).
- Haarlinien: das ursprüngliche Skript habe ich nicht gefunden (nur das Messprotokoll `nachweise/i-t2/haarlinien.json`). **Nachgebaut:** Motiv 65k, alle Flächen RGB (32, 96, 144), Linien aus, p1/p4/p4m/cmm_d/pgg_s/pg_d1/pmg_h × n = 2, 4, 600×600. Messung: Pixel im 300×300-Fenster, die selbst nicht Referenzfarbe sind, deren Nachbarn links/rechts bzw. oben/unten aber schon. Das Zählergebnis ist in der Basis nicht 0 (Motivfeinheiten 18–80 je Fall), deshalb ist der Maßstab ein **Pixelvergleich Basis gegen N3 nach Abzug des Vektors: 0 abweichende Pixel in 14/14 Fällen** (davon 4 mit Vektor ≠ 0). Hinweis: die Vektoren bei diesen Fällen sind Gittervektoren, das Bild ist dort translationsinvariant; der Test belegt „keine neuen Nähte“, nicht die Richtung.

### 3.2 Matrizen gegen `2127185c` (Vektor entfernt)
| Matrix | Fälle | identisch |
|---|---|---|
| Quadrat I-T3 (Raute, 65k, frei, Farbe; 28 Varianten, 2/4/8, frei/lückenlos, 3 Seeds; SVG-Primitiven) | 2 016 | **2 016** |
| Quadrat Drehling | 336 | **336** |
| **Quadrat gesamt** | **2 352** | **2 352** |
| Hex (Kern, Zeile für Zeile inkl. Schicht- und Gesamt-Primitiven) | 2 016 | **2 016** (0 Abweichungen; Status 1 122 ok, 780 Komposition, 36 fest, 78 Suchlimit) |
| Dreieck 2a (Kern) | 288 | 258 identisch; 30 weichen ab (alle 30 sind die ok-Fälle p1 → p2, n = 1; siehe 3.3) |

Der Quadrat-Referenzwert 2 352 = I-T3-Matrix (`i-t3-browser.mjs`, Primitiven unabhängig von der Gruppe, daher unverändert) + Drehling 336.

### 3.3 Dreieck
- Drehprobe 126 Fälle (Orientierungen p6, p6m, pmm, p2, alle Lagen, n = 1–4, Basisgrößen 4/5/8, Kontrollmotiv sowie Drehling- und Frei-Fixtures): Modell neu ≤ 1 px, WIP bis 14 px, Schwerpunkt-Kontrolle ohne Anker 0/120 zentriert.
- p1: Schwerpunkt der Ausgangsmasche, Vektor (0, −17,32) bei Größe 5 (7/7 Fälle je n).
- Die 30 abweichenden Dreieck-2a-Fälle: alle erklärt durch die Verschiebung (0, −17,32) der SVG-Matrizen. Fehlende sichtbare Flächen: **0**. Das alte Soll („kein Vektor“) war für p1 nicht belegt; neues Soll: Vektor wie oben.

### 3.4 Hex
- Anker des Lösers (|Vektor| = `quarterResult.offset`) für [1,0], [0,1], [1,1], [2,−1], [−3,2]: 11,547 / 11,547 / 20 / 20 / 30,551 px.
- In allen 2 016 + 336 Matrixfällen ist der Anker [0,0] (kein Zeuge der Stufe 3/4), der Vektor also 0. Das ist der Grund, warum die Hex-Matrix unverändert ist.
- **Testweise künstlich versetzter Anker** (nur Test, nicht im Produkt; 16 Zeilen: p6 und weitere, n = 1–3, Größe 4): Drehprobe um die Bildmitte, Versatz 0 in 16/16 (`bestDelta` [0,0]); SVG-Raster gegen Canvas: Randband ohne zusätzliche Abweichung (`svgEdgeDiffPct` auf Basisniveau), d. h. das SVG-Culling berücksichtigt den Vektor.

### 3.5 Quadrat, Drehproben der verschobenen Fälle
- 840 Fälle in 3 Basisgrößen (4/5/8) × n = 2, 3, 4, 6, 8 × frei/lückenlos, gültig 555; mit Vektor ≠ 0: 78 (cm_d2 n=3, pg_d1/pg_d2 n=4/8, pgg_s, pmg_h/d1/d2 n=4/8).
- Dunkelpixel-Drehprobe/Spiegelprobe mit Offset-Kontrolle: 528 geprobt, 521 mit Trefferquote ≥ 0,98 und unterscheidend gegenüber Kontrollversatz; bei den 78 verschobenen 76 bestätigt. Die restlichen Fälle sind Gleitachsen bei n = 8 (frei, pg_h/pg_v) und liegen im Suchbereich der Probe (±320 px), nicht an der Verschiebung (unverschobene Fälle zeigen dasselbe).
- Verschiebungen bei Basisgröße 5: pg_d1 n=4 (−30, 30), pg_d2 n=4 (30, 30), pmg_h n=4 (0, 60), pmg_d1/d2 n=4 (60, 0), pgg_s n=4 (0, 60); bei n = 8 doppelt.

### 3.6 Eingabe (Browser, DPR 1 und 2, Dreieck p6, n = 3, Vektor (−30, 0))
| Pfad | Ergebnis |
|---|---|
| Klick auf gezeichneten Knoten (Ansichtsposition) | 2/2 richtiger Knoten; Kontrolle (ohne Vektor) träfe jeweils einen anderen: 2/2 |
| Freier Endpunkt | gezeichnet exakt an der Klickposition (Fehler 0 px), DPR 1 und 2 |
| Alternativnetz p/q + Vorschauseite | p liegt bei Klick − Vektor (Abweichung 0,7 px durch Rundung der Mausposition), Seite = erwartet |
| Hover-Punkt | richtiger Knoten |
| Flächenfärbung, Zoom/Pan, Ebenengriffe | **kein Zeigerpfad auf der Leinwand** in `sketch.js` (Färbung läuft im Panel über Trails im Modellraum, Zoom = Browser-Pinch, Ebenengriffe sind DOM). Verhalten daher nicht geprüft, Begründung dokumentiert. |
| Quadrat pgg_s n = 4 (Vektor (0, 60)) | Treffer, Klick, freier Endpunkt, Grenzprüfung im Bildschirmraum (siehe Zwischenstand) |

## 4 · Tests (`node --test tools/truchet/*.test.cjs`)
Sauber `2127185c`: 4/30 rot (Nr. 8, 20, 21, 26). Mit N3: 5/30 rot (dieselben + Nr. 27). `git diff --check` sauber.
| Nr. | Klasse | Ursache |
|---|---|---|
| 8 | (a) historisch + (b) | `tileHex()`-Hunks vorher schon; neu `core/export.js` in der Pfadliste |
| 20 | (a) + (b) | `core/tiling.js`, Worker vorher; neu `core/export.js`, `sketch.js` |
| 21 | (a) | Byte-Pin `core/tiling.js`, schon vorher rot |
| 26 | (a) + (b) | zwei `tileHex()`-Hunks vorher; neu `@@ -532 … coveredRectCorners()` (freigegebener Hunk) |
| 27 | (b) | Byte-Pin `core/export.js` 35 497 statt 35 257 Bytes = SVG-Gruppen-Hunk |
(c) unerwartet: keiner. Guard gegen `114a100a` / `b3651870` meldet `core/export.js`, `core/tiling.js`, `core/truchet.js`, `sketch.js` (N3, freigegeben) und `core/truchet-worker.js` (freigegebener Altbestand).

## 5 · Sichttest
Voraussetzung: Erweitert-Modus, Ebene „Truchet“ einschalten, Motivansicht nach Bedarf.
| # | Form / Motiv | Einstellung | Erwartung | Fehlerbild |
|---|---|---|---|---|
| 1 | Dreieck, Drehling-Motiv (3-Knoten-Dreieck) | Größe 5, Gruppe p6, n = 3, Seed 5, lückenlos | Drehzentrum der 6-zähligen Symmetrie liegt in der Leinwandmitte; Tooltip „Ansicht zentriert auf das Symmetrieelement (Verschiebung −30 / 0 px)“ | Muster dreht sich um einen Punkt neben der Mitte; Tooltip fehlt |
| 2 | Dreieck, beliebiges Motiv | p1, n = 1, Größe 5 | Mitte = Schwerpunkt der Ausgangsmasche, 17,32 px nach oben verschoben; Tooltip „… Schwerpunkt der Ausgangsmasche, kein Symmetrieelement“ | Verschiebung nach unten (+52) |
| 3 | Quadrat, Linienmotiv | pgg_s, n = 4, Größe 5 | Verschiebung (0, 60); Drehzentrum in der Mitte | 2-fach-Zentrum außerhalb der Mitte |
| 4 | Quadrat | pg_d1, n = 4 | Verschiebung (−30, 30), Gleitachse durch die Mitte | Achse versetzt |
| 5 | beliebig mit Vektor ≠ 0 | Knoten anzeigen, auf Knoten klicken | Der angeklickte Knoten wird Linienstart | anderer Knoten oder keiner |
| 6 | beliebig | freien Endpunkt setzen | Punkt erscheint genau unter dem Mauszeiger | Versatz um den Vektor |
| 7 | beliebig | Alternativnetz p, q, dann Maus über die Gegenseite | Vorschau folgt der Maus; bestätigte Seite = vorgeschaute | Seite vertauscht |
| 8 | beliebig | SVG exportieren, im Browser öffnen | Bild deckungsgleich mit der Leinwand, genau eine `<g transform>`, keine leeren Streifen am Rand | Randstreifen oder zweite Gruppe |
| 9 | Truchet aus | beliebig | exakt wie vor N3 (kein Vektor, keine Gruppe) | irgendeine Verschiebung |

## 6 · Offen / nicht belegt
- Hex-Zeugen mit Anker ≠ [0,0] kommen in der Matrix nicht vor; belegt ist nur der künstlich versetzte Anker im Test und die Betragsgleichheit zum Löser, nicht die Richtung an einem echten Zeugen.
- Die Haarlinien-Probe ist nachgebaut, nicht das Original.
- Die Zeilenvergleiche (Hex 2 016, Dreieck 288, Quadrat 336, I-T3 2 016) liegen im Scratchpad, nicht im Repo.
- Nächste Schritte laut Auftrag: P1 (eigener Commit mit Bericht), dann Dreieck 2b. **STOPP hier.**
