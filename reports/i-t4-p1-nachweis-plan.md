# I-T4 · P1 — Plan: Nachweis beschleunigen (kalter Lauf, pmm eingeschlossen)

Nur Dokument, **keine Codeänderung**. Stand `21939595` (Stufe 2 und Tooltip-Fix committet). **Freigabe abwarten.**
Messdaten: Chrome 158 headless, Hex Lage 1, Motiv 43e/97e/98i/99c, Basisgröße 5; Zählung in einer instrumentierten Kopie (nicht im Repo).

## 1 · Befund pmm (alle Formen, n = 1…4, lückenlos/frei, Seed 5 / neuer Seed / Wiederholung; 264 Messungen je Stand)
| Form | kalt (Spanne über Gruppen) | Status |
|---|---|---|
| Quadrat pmm_s/d | 42–140 ms | ok, fixed, bei n = 3 limit (je nach Gruppe) |
| Dreieck pmm_a0/b30/a60 | 21–36 ms | composition (24/24) |
| Hex, Motiv „frei“ (ordnung 10) | 24–78 ms | composition (24/24) |
| Hex Lage 1, lückenlos, n = 1…4 | 0,23–0,61 s | ok |
| Hex Lage 1, frei, n = 1 / 2 | 0,25 s / 0,67–1,57 s | ok |
| **Hex Lage 1, frei, n = 3** | **11,0–11,8 s** | **limit** |
| **Hex Lage 1, frei, n = 4** | **12,1–12,3 s** | **limit** |
**Langsamster Fall:** Hex pmm_a0, Lage 1, n = 4, frei: 12,3 s, Status „Suchlimit“ (pmm_b30 12,3 s, pmm_a60 12,1 s; n = 3 ebenso 11–12 s). Alle anderen pmm-Fälle liegen unter 1,6 s.
**Wo die Zeit liegt** (Profiler, Hex pmm_a0, n = 3, frei, 12,6 s synchron): `hexImageType` (Nachweis) 10,97 s = **87 %**, davon `hexTrace` 7,6 s und `hexDetect` 7,2 s (überlappend); Suche (`hexSolve` ohne `visit`) ≈ 0,14 s, `hexGridType` 0,04 s, Müllsammlung 1,16 s. Aufteilung Gesamtzeit bei einem fertigen Bild (`ok`, Hex n = 2): Vorbereitung im Worker ≈ 27 ms, Katalog 0,1 ms, Suche samt Nachweis 1,4 s, Übergabe (Antwort, Ergebniscache-Kopie, Anwendung) 64–78 ms, Zeichnen 11 ms (Quadrat) bis 56 ms (Hex).
Der Aufwand je Kandidat wächst mit n (Bildtyp ≈ 65 ms bei n = 2, ≈ 207 ms bei n = 3, ≈ 380 ms bei n = 4), das Budget sinkt ebenso (120 / 53 / 32 Bildtypen), das Produkt bleibt bei 8–12 s: das Suchlimit kostet immer die volle Zeit. Mit Stufe 2 zahlt man das nur noch einmal je Gruppe und Geometrie (Seedwechsel jetzt 40–45 ms).

## 2 · Wo der Nachweis rechnet (Zählung im Fall Hex pmm_a0, n = 3, frei)
| Größe | Wert |
|---|---|
| Bildtypbestimmungen (`hexImageType`) | 53 (= Budget) |
| `hexTrace`-Aufrufe | 636 (≈ 12 je Bildtyp: 1 + Zeugenoperationen + Basis im Detektor + je gefundene Symmetrie 1) |
| verarbeitete Primitive (Strecken) | 7 683 168 |
| **davon verschieden** (Etikett, Gewicht, Endpunkte) | **44 498** (Wiederverwendung ≈ 173×) |
| `gcd`-Aufrufe (BigInt) | 150 737 794 |
Vergleich Hex pg_a0, n = 2, frei: 120 Bildtypen, 882 Aufrufe, 5,3 Mio. Primitive, 41 436 verschieden (128×), 102 Mio. `gcd`. Lückenlos (n = 3): 1 Bildtyp, 195 k Primitive, 5 k verschieden (39×).
Folgerung: Derselbe Linienträger wird je Kandidat und je Aufruf von `hexTrace` neu in exakte Rationalzahlen umgerechnet (Vektorprodukt, `gcd`, `bezout`, `rat`, `ratMod`), obwohl Kandidaten sich nur in der Belegung der Plätze unterscheiden. Dieselbe Rechnung gilt für das Dreieck (`triangleType` ruft `hexDetect`).

## 3 · Maßnahmen
Alle Maßnahmen ändern nur die Rechenzeit. Das Budget (`++expensive`), die Reihenfolge der Kandidaten und das Limit **(c) bleiben unverändert** (Limit 120 bzw. `max(32, ⌊480/n²⌋)`: ändert den Status, ausgeschlossen).

### (a) Zwischenergebnisse je Linienträger / Primitive wiederverwenden
- **Was:** Die Größen, die nur von einem Primitiv und `n` abhängen (Träger-Schlüssel `tag|A|B|c`, Verschiebung `shift`, Start `t`, Länge `finish`, Gewicht), je Primitiv einmal berechnen und im Problemobjekt (`p`) ablegen: Schlüssel = Etikett + Gewicht + Endpunkte (die 44 k verschiedenen Primitive); gleiches für `movedTrace` je (Platz, Zustand, Operation). `hexTrace` fasst dann nur noch Ereignisse je Träger zusammen. Zusätzlich: `hexDetect` berechnet `hexTrace(pieces)` ein zweites Mal, das von `hexImageType` schon vorliegt (1 von ≈ 12 Aufrufen).
- **Erwartete Ersparnis (Annahme aus den Messwerten, im Prototyp zu bestätigen):** Eigenzeit `hexTrace` 3,2 s + `gcd` 2,2 s + `affine` 1,2 s + `rat` 0,2 s von 12,5 s lassen sich fast vollständig auf je ein Mal je verschiedenem Primitiv zurückführen; die Ereignissortierung (`event` 1,5 s, `signBig` 0,2 s) bleibt. Erwartung: **12 s → 4–5 s** (Faktor 2,5–3), Wiederverwendungsfaktor 173 auf dem Primitivniveau, abzüglich Schlüsselbildung. Lückenlos (0,4 s) und kleine n kaum betroffen (Gewinn 2–3×).
- **Speicher:** Primitive-Tabelle begrenzen wie die Zwischenspeicher aus Stufe 2 (Eintragszahl, Verwerfen ändert nie ein Ergebnis); 44 k Einträge ≈ wenige MB; Obergrenze z. B. 100 000, Leeren mit dem Problemobjekt.

### (b) Ganzzahlige Schnellpfade vor BigInt
- **Was:** Für `gcd`, `bezout`, `rat`, `affine` einen Pfad mit `Number`, solange alle Zwischenwerte exakt sind (Prüfung `Number.isSafeInteger` für jeden Operanden **und** jedes Zwischenprodukt, sonst derselbe BigInt-Pfad wie heute). Ergebnisse werden als BigInt in dieselbe Darstellung zurückgegeben.
- **Erwartete Ersparnis:** 150 Mio. `gcd`-Aufrufe mit kleinen Operanden laufen als `Number` etwa 5–10× schneller als als `BigInt`. Nach (a) sinkt die Zahl der `gcd`-Aufrufe um den Faktor ≈ 100–170; (b) bringt danach nur noch ein Restgewinn (geschätzt 10–20 % der verbleibenden Zeit) und ist **nur dann zu bauen, wenn (a) allein nicht ausreicht**. Risiko: Überlaufprüfung muss lückenlos sein (Zwischenprodukte, nicht nur Ein- und Ausgaben).

### (c) Limit bleibt
Unverändert. Hex pg_a0 und pm_a0, n = 2, frei bleiben „Suchlimit“; ebenso pmm, n = 3 und 4, frei (Lage 1).

### (d) pmm / Exaktheit zuerst, Typbestimmung nur bei Bedarf (mathematisch gleichwertig)
Frage: Löst für pmm (zwei Spiegelachsen) eine Vorprüfung oder andere Reihenfolge den Nachweis seltener aus, ohne den Status zu ändern?
- **Reihenfolge ändern: nein.** Das Budget zählt Besuche, und ein Bild, das ein exakter Zeuge ist, kann dann früher oder später in den Besuchen auftreten: das ändert „limit → ok“ oder „ok → limit“. Ausgeschlossen.
- **Vorprüfung, die dieselben Besuche zählt: ja, möglich.** Beobachtung: Eine Typbestimmung eines Kandidaten wird nur gebraucht, (i) wenn er **exakt** ist (`rank = 0`, die Suche endet), oder (ii) wenn die Suche **ohne exakten Zeugen und ohne Limit** endet (dann entscheidet der kleinste Rang aus den Typen aller besuchten Kandidaten über den Pool, Stufe 2, „gewählt → erkannt“). Bei Fall (iii) **Limit** wird jedes Ergebnis verworfen: alle bis dahin berechneten Typen waren umsonst (in den 12-s-Fällen alle 53). Entwurf: erste Runde je Kandidat nur die Frage „ist er exakt (= gewählte Gruppe)?“ (früher Abbruch beim ersten Beleg einer zusätzlichen Symmetrie: Drehung ab Ordnung 3, zentrierte Translation, zusätzliche Spiegel-/Gleitachse); der volle Typ wird erst berechnet, wenn die Suche ohne Exakten und ohne Limit endet (dann in derselben Reihenfolge wie heute, Pool und Rang identisch). Besuchszahl, Budget und alle drei Ausgänge bleiben bitgleich.
- **Erwartete Ersparnis:** In den Limit-Fällen entfällt die Klassifikation für fast alle 53 Kandidaten; es bleibt die Exaktheitsfrage. Wie viel das ist, hängt davon ab, wie früh die zusätzliche Symmetrie gefunden wird. Das ist **nicht gemessen**: welche Obergruppen die 53 besuchten Kandidaten im 12-s-Fall haben, wurde nicht ausgewertet (Annahme: überwiegend Drehung ab Ordnung 3, die sich früh prüfen ließe). Schätzung **2–4×** zusätzlich zu (a); im Prototyp zu messen (Schritt 1 unten). Für Fälle mit exaktem Zeugen (`ok`) kaum Gewinn, für p6m/cmm-Fälle bei erfolgreicher Suche kein Gewinn.
- **Gilt allgemein**, nicht nur für pmm: dieselbe Struktur in pm, pg, pmg, pgg, cmm (Hex und Dreieck). pmm ist nur der Fall mit der meisten Zeit, weil die Gruppe viele Zusatzsymmetrien in den Hex-Perioden erzwingt.
- **Beweislast:** (1) „exakt?“ ist genau dann wahr, wenn `hexDetect(...)` die gewählte Gruppe liefert: Gleichheit auf allen besuchten Kandidaten aller Matrizen prüfen (über 10⁵ Kandidaten, eingebaute Kontrolle in einer Testbauart); (2) Ausgänge limit/ok/Pool unverändert (Fall für Fall).

## 4 · Reihenfolge und Prüfplan
1. **Prototyp-Messung ohne Änderung am Produkt** (Kopie im Scratchpad): (a) und (d) einzeln und zusammen am Fall Hex pmm_a0 n = 3/4 frei, pg_a0 n = 2 frei; Zeit und Zähler. Abbruchkriterium: Ersparnis < Faktor 2 → nicht umsetzen.
2. Umsetzung in `core/truchet.js` (nur die Funktionen `hexTrace`, `movedTrace`, `hexImageType`, `hexDetect`, `hexPreferred`, `triangleType`/`trianglePreferred`), je Maßnahme ein eigener Commit.
3. **Fall für Fall gegen `8a7cf875`** (bzw. den Stand vor der Maßnahme): Hex 2 016, Dreieck 288 + 2b-Kern 624 + Zeugenserie 192, Quadrat 2 352 (Status, `quarterResult` ohne `searchMs`, Geometrie), im synchronen und im Worker-Betrieb (`TRUCHET_WORKER=1`); zusätzlich die langsamen Fälle (Lage 1: alle 42 Gruppen × n = 2…4 × frei × 3 Seeds, synchron, einmalig) mit Statusvergleich; `hexImageType`/`hexTrace`-Schlüssel je besuchtem Kandidaten gegen die alte Implementierung (Testbauart, beide Pfade im selben Lauf).
4. Hex pg_a0/pm_a0/pmm, n = 2…4, frei bleiben „Suchlimit“; Truchet aus 60/60; UI-Block ≤ 200 ms; Worker-Verhalten (`i-t4-p1-stufe2-verhalten.mjs`).
5. Zeitmessung kalt / Seedwechsel / Gruppenwechsel / Wiederkehr (`i-t4-p1-pmm.mjs`, `i-t4-p1-hexlimit.mjs`).

## 5 · Dateien
Ändern: `core/truchet.js` (die genannten Funktionen). Neu: Messskripte unter `tools/truchet/`, Bericht `reports/i-t4-p1-nachweis.md`. **Nicht ändern:** Tests, Baselines, Goldens, `core/truchet-worker.js`, Sitzung und Export (keine neuen Felder).

## 6 · Grenzen dieses Plans
- Die Ersparnisse sind Schätzungen aus Zählung und Eigenzeit, noch nicht am Prototyp gemessen (Schritt 1).
- Die Zählung stammt aus einer instrumentierten Kopie auf einem Fall (Lage 1); andere Motive können anders verteilt sein.
- Primitive-Gleichheit (a) setzt voraus, dass Endpunkte als exakte Rationalzahlen verglichen werden; das ist heute der Fall (BigInt-Koordinaten).

## Freigabe
Bitte freigeben: Schritt 1 (Prototyp-Messung), danach Umsetzung von (a) und (d); (b) nur bei Bedarf.
