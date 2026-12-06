# I-T4 · Dreieck, C2 Plan: die Mitte geht in die Kachelung ein (nur Analyse, kein Code)

Zweig `fix/truchet-dreieck-fuellung`, Stand C1b `e43c6d72`. Kein Produktcode, kein Push, kein Merge, L3 nicht erneut gelaufen (nichts geändert). Gemessen wurde an einem **Wegwerf-Prototyp im Scratchpad** (Kopie des Arbeitsbaums mit einem Patch an `core/truchet.js`, nie im Repo; Dateien am Ende). Alles, was nicht gemessen ist, steht als Annahme da.

## 0. Befund vorab (zwei Korrekturen und ein Messgrenze)

1. **Korrektur zu C0.** C0 meldete „10 von 16 Zeugenmotiven haben Linien im Innern der Mitte“. Das gilt nur für ein **10-Knoten-Raster** (Ordnung 3, per `projectGridSpec`). Die Zeugenserie (`i-t4-dreieck-zeugen.mjs`) und der Sichttest laden `?ordnung=3` per URL und erhalten tatsächlich das **6-Knoten-Raster** (Ordnung 2; gemessen: `gridSpec.ordnung` 2, 6 Knoten, gegen 10 bei `projectGridSpec`). Auf diesem Raster haben **alle 16 Zeugenmotive eine unbelegte Mitte** (gemessen: 16/16 „unbelegt“, 0 Linien im Innern). Folge: **M2 lässt die Zeugenserie (192 Zeilen) unverändert**; C0 hatte das Gegenteil erwartet.
2. **Matrix `kern`**: von vier Motiven sind `frei` und `schraeg` belegt (je eine Linie im Innern der Mitte), `drehling` und `asymmetrisch` unbelegt; `kanten` (Linien nur auf den Seiten) ist unbelegt. Betroffen wären also **144 von 288** `kern`-Zeilen, **0 von 72** `kanten`-Zeilen.
3. **`Dreieck.json`** (Philipps Datei) lag zu C0-Zeiten in `~/Downloads`, ist dort jetzt nicht mehr; ich konnte sie nicht neu laden. Ersatz: ein selbst gebautes Motiv „Mitte schwarz, Ecken weiß“ (Außen- und Mittendreieck gezeichnet, Mitte schwarz von Hand). Philipp sollte seine Datei im Sichttest nutzen.

## 1. M2 konkret

**Modell (Prototyp so gebaut).** `states = Bahn(T_U) ∪ Bahn(T_D)` mit Duplikaterkennung über `tileKey` und einer Herkunftsmarke je Zustand (1 = nur Eck, 2 = nur Mitte, 3 = beide Bilder gleich). `T_D` ist die Mitte-Kachel aus `centreReading` (C0), `turns`/`profiles`/`cornerEnds` wie bisher je Zustand. **Nur wenn die Mitte „belegt“ ist** (nicht „unbelegt“, nicht „gleich“) kommt `T_D` in die Liste. Sonst ist die Zustandsliste **identisch** zu heute, also dieselbe Suche, dasselbe Ergebnis. Messung: Zustandszahl 4 bis 12 (je nach Motiv).

**Welche Gruppen tragen beide Kacheln.** Strukturell **alle 42**: Der Orbit-Vertreter bekommt einen Zustand aus beiden Bahnen, die übrigen Plätze des Orbits deren Bilder (`turns`). Eine Kachel gilt je Orbit, nicht je Zelle. Bei Gruppen mit Auf/Ab-vertauschender Operation (Halbdrehung, 60°, „a“-Achsen) liegt das Bild der Mitte-Kachel also auch auf dem Partnerplatz mit anderer Ausrichtung; bei den 13 typerhaltenden Gruppen bleibt sie in ihrer Ausrichtung. Ob eine Lösung **mit beiden** Kacheln existiert, entscheidet die bestehende Passprüfung (`fit`, `hexMesh`, `hexBoundaryCheck`), unverändert.

**Messung (Prototyp, 24 Zufallsmotive mit belegter Mitte auf dem 6- und 10-Knoten-Raster, 2 bis 4 Linien je Motiv, alle 43 Ids, Größe 1 (n = 2), „frei“ und „lückenlos“, Suche bis 400 Lösungen; 1971 Fälle).** Kategorien: *both* = Lösung enthält Zustände beider Herkunft, *exakt* = erkannte Gruppe = gewählte Id.
| Gruppe | frei | lückenlos |
|---|---|---|
| `p1_u` (echtes p1) | both+exakt 24/24 | both+exakt 19/24 (+2 nur Mitte exakt) |
| `p2` | both+exakt 24/24 | 15/24 |
| `p1` (Halbdrehung, Ergebnis p2) | both, nicht „exakt“ im Sinn von p1 (24/24; das alte `p1` liefert wie heute p2) | 16/24 |
| `cm_a0` / `cm_b30` | 3/24 bzw. 1/24 both+exakt | 3/24 bzw. 1/24 |
| `pm_a0`, `pm_b30`, `pmm_b30`, `p3`, `p6m` | 1 bis 2/24 both+exakt | 0 bis 1/24 |
| `pg_*`, `pmg_*`, `pgg_*` | keine both+exakt (both nicht exakt in einzelnen Fällen) | dito |
Der Rest ist „keine Lösung mit Mitte“; bei den hochsymmetrischen Gruppen liegt es meist daran, dass **für ein Zufallsmotiv schon die bisherige Eck-Lösung fehlt** (in 1644 von 1971 Fällen, 694 alte und 950 neue Ids, gab es auch ohne Mitte keine Lösung). **Das ist keine Aussage „geometrisch nicht erfüllbar“**: die Suche war auf 400 Lösungen und auf n = 2 beschränkt, bewiesen ist nichts.
**Motiv „Mitte schwarz, Ecken weiß“ (Ersatzfixture, belegt):** bisheriger Pfad: Bild einfarbig weiß (Mitte unbeachtet); mit M2: Lösungen mit beiden Kacheln für **alle** getesteten Ids; **exakt** (both, Rang 0) bei `pm_b30`, `cm_a0`, `cm_b30`, `pmm_b30`, `p3m1_B`, `p6m`; bei `p1`, `p1_u`, `p2`, `p3`, `pm_a0`, `p6` nur mit größerer erkannter Obergruppe (Rang > 0). Bei Größe 1 ist der Raum klein; ob größere Maschen mehr Gruppen exakt erreichen, ist **nicht gemessen** (siehe Abschnitt 6).

**Bevorzugung.** Vorschlag: Rang (erkannte Gruppe gleich gewählter Id) **zuerst**, innerhalb gleichen Rangs „beide Kacheln“ vor „nur eine“. Dann bleibt „gewählt → erkannt“ so streng wie heute, und die Mitte verbessert nur die Wahl unter gleichwertigen Bildern. Rückfall: Gibt es keine Lösung mit Mitte im besten Rang, gilt das heutige Bild (Eck-Kachel) mit Status „Mitte nicht verwendet (Grund)“.

**Die 19 alten Ids bytegleich?**
- Unbelegt oder gleich (Zeugenserie, `kanten`, Standardmotive, Quadrat/Hex-Korpus, Sitzungs-Rundlauf): **ja**, weil die Zustandsliste dieselbe ist (im Prototyp nur eine zusätzliche Eigenschaft `origin` an den Zustandsobjekten, ohne Wirkung).
- **Belegt: nein, hier ändert sich das Bild absichtlich**: Das ist der Zweck. Betroffen sind Dreieck-Motive mit Linie im Innern der Mitte oder von Hand gefärbter Mitte. In der Messung: von 61 Fällen alter Ids, in denen die bisherige Lösung existierte und exakt war, bekamen 57 eine Lösung mit beiden Kacheln (52 davon exakt), 4 blieben ohne (Bild gleich). Im Regressionsnachweis heißt das: Matrix `kern` 144 von 288 Zeilen bekommen eine **neue Referenz** (`frei`, `schraeg`), die übrigen 144 und `kanten` 72 bleiben bytegleich; Zeugenserie 192 bytegleich; Truchet-aus-Korpus 60/60 (kein Dreieck) bytegleich.

## 2. Definition „unbelegt / belegt“

Entscheidung (Empfehlung, Philipp entscheidet): **inhaltlich, nicht nach Herkunft.** *Belegt* = (mindestens eine Linie im offenen Innern der Mitte) **oder** (bei sichtbaren Flächen: eine Mitte-Fläche hat keine Standardregel `max-contrast-gray` **und** die Farbmenge der Mitte weicht von der der Ecke ab); *gleich* = Bild der Mitte liegt in der Bahn des Eck-Bildes; sonst *unbelegt*. Das ist die in C1b eingebaute Alternativdefinition; der Herkunftsmarker `params.source` wird nicht mehr gebraucht (er fiel im C0 bei Palette mit Standardregel und bei einheitlich handgefärbten Motiven durch).
Prüfung (Prototyp auf dem 6-Knoten-Raster, Ordnung 2):
| Fall | Mitte | Herkunftsmarker (C0-Def.) | inhaltlich (Empfehlung) |
|---|---|---|---|
| Standard, Auto-Füllung (Mitte #545454, Ecke #a0a0a0) | unbelegt | unbelegt | unbelegt ✓ |
| Palette `max-contrast-gray` (gleiche Regel) | unbelegt | **belegt ✗** | unbelegt ✓ |
| alle Flächen von Hand weiß / alle schwarz | unbelegt | belegt ✗ | unbelegt ✓ |
| Mitte schwarz, Ecken weiß (Ersatzfixture) | belegt | belegt | belegt ✓ |
| nur Mitte von Hand schwarz, Ecken Standard | belegt | belegt | belegt ✓ |
| nur Außendreieck (eine Fläche über alle Orte) | unbelegt | belegt ✗ | unbelegt ✓ |
| 16 Zeugenmotive (6-Knoten-Raster) | unbelegt | unbelegt | unbelegt ✓ |
| Matrix `frei`, `schraeg` | belegt (1 Linie) | belegt | belegt ✓ |
**Grenzfall, bewusst:** Ecken von Hand schwarz, Mitte **unberührt** (Standardgrau): *unbelegt*, weil die Standardfüllung nicht als Absicht gilt (nicht gemessen, folgt aus der Definition). Wer das als „belegt“ wertet, braucht ein anderes Kriterium (z. B. Mitte ≠ Eck unabhängig von der Regel); das ist eine Entscheidung für Philipp.

## 3. Statustext (de/en), Ablösung des C1b-Hinweises

Der Hinweis `truchet.centreUnused` („Das mittlere Teildreieck … wird noch nicht verwendet.“) entfällt mit C2b. Neu, nur bei belegter Mitte, in der Statuszeile der Truchet-Leiste:
- **Mitte verwendet** / *Centre used* (Lösung enthält die Mitte-Kachel).
- **Mitte nicht verwendet: die Gruppe lässt die Mitte nicht zu** / *Centre not used: this group does not allow the centre* (Grund `fixed`: kein Zustand der Mitte vereinbar mit den Fixpunkten der Gruppe; im Prototyp gemessen durch eine Suche nur mit Mitte-Zuständen).
- **Mitte nicht verwendet: sie passt nicht zu den Nachbarn** / *Centre not used: it does not fit the neighbours* (Grund `composition`, also Naht oder Farbe; im Modus „lückenlos“ zusätzlich „im Modus „frei“ könnte es gehen“ nur, wenn eine Probelösung in „frei“ gelingt, sonst entfällt der Zusatz).
- **Mitte nicht verwendet: Suchgrenze erreicht** / *Centre not used: search limit reached* (`limit`; nur „nicht nachgewiesen“, nie „unmöglich“).
Unbelegt/gleich: kein Text. Daten laufen über `quarterResult.centre = {state, reason}` (Teil des Ebenenergebnisses, nicht der Sitzung).
Messung der Gründe (1612 von 1943 Fällen ohne Mitte-Lösung): **fixed 950, composition 662**. In 40 von 176 Fällen, in denen die Mitte in „frei“ möglich ist, scheitert sie in „lückenlos“ (23 %); das ist der Anteil, in dem der Zusatz erscheinen würde.

## 4. Zeugenserie und Naht

- Die 192 bestehenden Zeilen bleiben unverändert (alle Mitten unbelegt, Abschnitt 0). Neu: eine **zweite Serie „Zeugen mit belegter Mitte“** je Gruppe, mit Zeilenspalte `centre` (verwendet / nicht verwendet + Grund) und Zeugen, bei denen die Lösung die Mitte-Kachel wirklich trägt (both+exakt). Erwartung nach der Messung: für `p1_u`, `p2`, `cm_*`, `pmm`, `cmm` gut erreichbar, für `pg`, `pmg`, `pgg`, `pm_b`, `p3`-Familie **selten**; dort bleibt „nicht nachgewiesen“, nicht „unmöglich“. Die Suche läuft wie in 2b/C1a (Zufallsmotive, hier zusätzlich mit Mittenlinie); Aufwand siehe Abschnitt 6.
- **„Lückenlos“ scheitert nicht generell** (Erwartung aus dem früheren Plan: oft Naht): Gemessen 136 von 176 Fällen mit Mitte-Lösung gehen in „frei“ **und** „lückenlos“. Naht-Text nur im Einzelfall (Abschnitt 3).
- Detektor: Er prüft heute das Bild, nicht die Herkunft der Kachel. Für die neue Serie kommt ein Merkmal „mindestens ein Platz mit Mitte-Zustand“ aus dem Ergebnis (Testwerkzeug), nicht aus dem SVG.

## 5. Nebenwirkungen

- **Berührt:** `core/truchet.js` (`hexSource` liefert `T_D`, `hexTileStates` für zwei Kacheln, `triangleProblem`, `trianglePreferred` mit Rang vor „beide“, `compileTriangle` schreibt `quarterResult.centre`, `centreReading`/`centreHint` werden Teil der Entscheidung), `ui-truchet.js` (Statuszeile), `ui-i18n.js` (Texte, Pins prüfen L3). **Nicht berührt:** `tiling.js`, `export.js`, `session*.js`, `sketch.js`, `core/truchet-worker.js` (liest dieselbe Quelle). Die Ausgabe schreibt `hexWrite` je Zustand allgemein, ohne Änderung.
- **Pins N und E:** Keine geschützte Datei betroffen, `core/truchet.js` ist auf diesem Zweig eine neue Datei; L3 in jeder Stufe (200 Dateien) nennt den Main-Pin `test-confirm-dialog` weiter als erwartete Ausnahme. Ob die N-Hunk-Paare (`tools/dev/before-truchet.js`) neu abzuleiten sind, ist **nicht geprüft**; Prüfpunkt in C2b.
- **Sitzungsschema:** Variante 1 (Empfehlung): **kein neues Feld**. Ein Risiko: `Truchet.restore` setzt `state.attempt` anders als der Lösungsschlüssel (aus dem Code gelesen, **nicht im Browser geprüft**), die gespeicherte Ebene wird beim Laden also neu gelöst. Eine ältere Dreieck-Sitzung mit belegter Mitte ändert dann beim Laden ihr Bild (Fix gewollt), eine mit unbelegter Mitte nicht. Variante 2: ein **optionales Feld** `centre` im Truchet-Block („aus“/„an“, fehlt = Wahl der Version), in `sessionView`/`validate` von `core/truchet.js`; `core/session.js` reicht den Block nur durch, bleibt unberührt; die alte App verwirft das Feld still (zeichnet ohne Mitte), lehnt also nicht ab.
- **Alte App und neue Sitzung:** bleibt wie in C1b: Sitzungen mit neuer Gruppen-Id lehnt `main` ab; M2 fügt keine Ids hinzu.

## 6. Stufen und Kosten (Schätzung, nicht gemessen)

| Stufe | Inhalt | Aufwand | Sichttest |
|---|---|---|---|
| **C2a** | Definition (Abschnitt 2) endgültig in `centreReading`, Statusdaten `quarterResult.centre` aus der **bisherigen** Lösung („Mitte nicht verwendet“ mit Grund „noch nicht einbezogen“), Texte de/en; Lösung und Bilder bytegleich | 0,5 bis 1 Tag | Statuszeile bei F1 bis F4 (siehe unten); Bild unverändert |
| **C2b** | zwei Kacheln im Solver nur bei belegter Mitte, Rang vor „beide“, früher Abbruch, Grund-Suche (`fixed`/`composition`/`limit`), Laufzeitmessung n = 2 bis 6, Regression (kern 144 Zeilen neu, Rest bytegleich), N-Paare prüfen | 2 bis 3 Tage | F1 (Mitte schwarz, Ecken weiß), F2 (Linie nur in der Mitte), F3/F4 wie heute, „frei“ und „lückenlos“ |
| **C2c** | Zeugenserie mit belegter Mitte, Detektor-Merkmal, Sichttest-Seite | 1 bis 1,5 Tage | je Gruppe ein Beispiel, Statuszeile „Mitte verwendet“ |
| **C2d** (optional) | Variante-2-Feld oder Naht-Probelösung „frei“ | 0,5 bis 1 Tag | Sitzung speichern/laden |
Summe C2a bis C2c: **3,5 bis 5,5 Arbeitstage**, plus L3 je Stufe etwa 40 min. Größte Unsicherheit: Laufzeit bei n ≥ 4 mit zwölf Zuständen (die bisherige Suche brauchte bei Größe 2 ohne frühen Abbruch bereits 20 bis 90 s je Fall im Prototyp; das Produkt bricht beim ersten exakten Treffer ab, **dessen Dauer mit „beide zuerst“ ist nicht gemessen**) und die Grenze 128 Lösungen im Produkt (`limit`), die vor dem ersten „beide“-Treffer greifen könnte.
Sichttest-Fälle: **F1** Mitte schwarz, Ecken weiß (Philipps `Dreieck.json`): Soll Mitte verwendet, schwarze und weiße Zellen; Fehler: alles weiß. **F2** Linie nur in der Mitte (Sehne): Soll Linie in einem Teil der Zellen oder Status „nicht verwendet (Grund)“; Fehler: stilles Verschwinden. **F3** Eck gefüllt, Mitte Standardgrau: Soll exakt wie heute, kein Statustext. **F4** Mitte = Halbdrehungsbild: Soll wie heute.

## 7. Risiken und offene Entscheidungen

Risiken: (1) Die Messung ist ein Prototyp mit Zufallsmotiven, Größe 1 und Suchgrenze 400; sie zeigt Machbarkeit, keine Häufigkeit in echten Motiven. (2) Laufzeit und `limit`. (3) „Beide“ erzeugt nicht immer ein schönes Bild (Kachel je Orbit konstant): braucht den Sichttest. (4) Rangvorrang kann dazu führen, dass die Mitte bei exakter Gruppe nicht eingeht („nicht verwendet“ trotz Möglichkeit mit anderer Gruppe). (5) Alte Sitzungen ändern ihr Bild (nur belegte Mitte). (6) Kein Beweis für „nicht erfüllbar“ vorhanden und keiner behauptet.
Entscheidungen für Philipp: (a) Definition belegt inhaltlich (Abschnitt 2) und Grenzfall „Ecken von Hand, Mitte Standard“; (b) Rang vor „beide Kacheln“ oder „beide Kacheln“ vor Rang; (c) alte Sitzungen mit belegter Mitte: Bild darf sich ändern (Variante 1) oder Schalter mit Feld (Variante 2); (d) Statustexte; (e) Freigabe von C2a allein als erstem Schritt.

## 8. Wo die Messung liegt (Scratchpad, nicht im Repo)

`/private/tmp/claude-501/s/169624572943/scratchpad/`: `mkm2.py` (Patch), `proto/` (gepatchte Kopie), `m2run2.mjs` (Messlauf), `m3agg.py`, `defs.mjs` (Definitionsfälle), `fcase.mjs` (Ersatzfixture), `mstat.mjs` (Matrix-Motive), `m3-*.jsonl`, `m4-*.jsonl` (Rohdaten). Die Messung hängt am Prototyp-Patch (Zustände aus zwei Kacheln, Herkunftsbits, Rang je Kategorie); sie wurde nicht gegen das Produkt-`trianglePreferred` geprüft.
