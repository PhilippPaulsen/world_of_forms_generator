# Schwarz-/Weißanteil im Dreieck bei gleicher Masche (Untersuchung)

Zweig `fix/truchet-dreieck-fuellung`, Stand `0a10c9b2`. Nur gemessen und im Scratchpad prototypisiert: **kein Produktcode, keine Tests, keine Baselines geändert.** Committet werden nur das Messwerkzeug `tools/truchet/i-t4-dreieck-anteil.mjs`, dieser Bericht und die Streugrafik `reports/i-t4-dreieck-anteil-streu.svg`. Das Werkzeug arbeitet auf einer Kopie des Repos (Messfunktion `Truchet.devBoard` und die Prototypen der Optionen werden nur dort eingefügt).

## 1. Ursache (gezählt, Hypothese bestätigt)
Philipps Motiv hat nur **zwei Kachelzustände** und beide sind einfarbig: Herkunft Eck (Bit 1) ist ganz weiß (Schwarzanteil 0), Herkunft Mitte (Bit 2) ganz schwarz (Schwarzanteil 1). Beide Kacheln haben dieselbe Fläche (0,5 : 0,5, Verhältnis Mitte : Eck = 1 : 1). Der Schwarzanteil des Bildes ist daher **genau** der Anteil der Plätze mit Mitte-Zustand (Korrelation r = 1,000, Schätzung aus den Zuständen gegen die gezeichneten Flächen: größte Abweichung 0,0). Die Suche prüft nur Gruppe und Kategorie (beide Kacheln kommen vor), nicht das Mengenverhältnis; wie viele Orbits Mitte statt Eck bekommen, hängt von der Lösung des Zwangssystems ab und streut stark.

Referenz: **Eck-Kachel allein** (so verhielt sich das Dreieck vor M2): 0 % Schwarz, das Bild ist immer ganz weiß (konstant). **Mitte-Kachel allein:** 100 % Schwarz.

Messung: Philipps Datei, 50 Seeds, frei, je Gruppe und Größe. Das Standardmotiv `kanten` (Standardfüllung, Mitte #545454, Ecken #a0a0a0, Anteil der dunklen Farbe) liefert identische Zahlen und identische Bilder-Zählung.

| Gruppe | Größe | Schwarzanteil min / Median / Max (%) | Mitte-Plätze-Anteil min–max | Mitte-Orbits je Bild min–max (von) | r(Mitte-Anteil, Schwarzanteil) | verschiedene Bilder | Seed Min / Max |
|---|---|---|---|---|---|---|---|
| p6m | 2 | 18 / 43 / 93 | 0.19–0.94 | 1–4 (von 5) | 1.000 | 25 von 50 | 20 (19 %) / 36 (94 %) |
| p6m | 3 | 25 / 50 / 91 | 0.25–0.92 | 2–8 (von 9) | 1.000 | 48 von 50 | 5 (25 %) / 43 (92 %) |
| p6 | 2 | 18 / 56 / 81 | 0.19–0.81 | 1–5 (von 6) | 1.000 | 24 von 50 | 15 (19 %) / 14 (81 %) |
| p6 | 3 | 16 / 50 / 83 | 0.17–0.83 | 2–10 (von 12) | 1.000 | 49 von 50 | 11 (17 %) / 37 (83 %) |
| p2 | 2 | 31 / 50 / 74 | 0.31–0.75 | 5–12 (von 16) | 1.000 | 50 von 50 | 3 (31 %) / 18 (75 %) |
| p2 | 3 | 30 / 47 / 63 | 0.31–0.64 | 11–23 (von 36) | 1.000 | 50 von 50 | 16 (31 %) / 18 (64 %) |
| cmm_a0 | 2 | 18 / 50 / 81 | 0.19–0.81 | 2–8 (von 10) | 1.000 | 48 von 50 | 20 (19 %) / 37 (81 %) |
| cmm_a0 | 3 | 25 / 47 / 72 | 0.25–0.72 | 6–15 (von 21) | 1.000 | 50 von 50 | 20 (25 %) / 18 (72 %) |

Streugrafik (alle 400 Bilder, Philipps Motiv): `reports/i-t4-dreieck-anteil-streu.svg` (Kopie in `Berichte-Truchet`). Alle Punkte liegen auf der Diagonalen, die Korrelation ist exakt.

**Der Anlass:** p6m Größe 2, Seed 20 ergibt 19 % Schwarz, Seed 36 ergibt 94 % Schwarz (fast weißes gegen fast schwarzes Bild bei gleicher Masche).

### Referenz Quadrat und Hex
Hex: Zweifarbiges Testmotiv (Außenring plus eine Sehne, eine Fläche schwarz, eine weiß), 50 Seeds, Größe 1 und 2: p2, pmm, cmm liefern den Farbanteil **konstant 20 %** (ein einziger Wert über alle 50 Seeds), wie erwartet (jede Kachel hat denselben Flächenanteil, es wird nur gedreht). p6 und p6m ließen sich mit diesem Testmotiv nicht belegen (`composition` bzw. `fixed`, Motiv ungeeignet). **Quadrat: nicht gemessen** — der Messaufbau brach mit dem Fehler „p is not iterable“ ab; die Erwartung (konstant) ist nur aus der Konstruktion geschlossen, nicht gemessen. Das Motiv ist nicht dasselbe wie beim Dreieck, weil Quadrat und Hex keine Mitte-Kachel kennen.

## 2. Optionen (Prototyp in der Kopie, Philipps Motiv, 50 Seeds, frei)
Der Prototyp setzt auf `trianglePreferred` auf: Bewertung des Schwarzanteils je Kandidat (Suchlauf mit Rang, Kategorie, Anteil), bei der Seed-Nachwahl 16 statt 8 Versuche. Bezugswert für den Anteil ist die Mischung gleich großer Kacheln (50 %). Zeile je Fall: Schwarzanteil min / Median / Max in %, Standardabweichung (sd), Zahl verschiedener Bilder von 50, exakt erkannte Gruppe von 50, Laufzeit je Seed (Median / Maximum, ms, einschließlich der Messfunktion, nur vergleichbar untereinander).

| Fall | A (jetzt) | B ±0,10 | B ±0,20 | C (Eck-Referenz) | C2 (Ziel 50 %) |
|---|---|---|---|---|---|
| p6m 2 | 18/43/93, sd 20, 25 Bilder, 58/277 | 43/50/56, sd 6, **8** Bilder, 136/528 | 37/56/62, sd 10, **15** Bilder, 73/411 | 6/18/25, sd 6, 7 Bilder, 385/820 | 43/56/56, sd 6, 8 Bilder, 431/845 |
| p6m 3 | 25/50/91, sd 15, 48, 168/1287 | 41/50/58, sd 7, 46, 403/1920 | 33/50/66, sd 11, 47, 237/1182 | 8/16/33, sd 7, 33, 4255/20568 | 41/50/50, sd 1, 38, 4226/7955 |
| p6 2 | 18/56/81, sd 15, 24, 75/417 | 43/56/56, sd 6, 12, 123/407 | 37/56/62, sd 9, 19, 87/319 | 18/25/56, sd 10, 12, 388/789 | 43/56/56, sd 6, 12, 399/823 |
| p6 3 | 16/50/83, sd 14, 49, 428/1099 | 41/50/58, sd 7, 49, 488/1872 | 33/50/66, sd 11, 49, 460/1108 | 16/25/41, sd 7, 49, 4108/8567 | 41/50/50, sd 2, 48, 4327/8013 |
| p2 3 | 30/47/63, sd 8, 50, 65/3686 | 41/48/58, sd 6, 50, 70/3662 | 30/47/63, sd 8, 50, 64/3642 | nicht gemessen | nicht gemessen |
| cmm_a0 2 | 18/50/81, sd 14, 48, 56/785 | 43/50/56, sd 5, 49, 434/1228 | 31/50/68, sd 11, 48, 55/749 | 6/25/37, sd 8, 40, 1512/2733 | 43/50/56, sd 2, 42, 1576/3045 |
| pmm_a0 3 | 16/50/83, sd 17, 32, 364/4036 | 50/50/50, sd 0, **19**, 632/8764 | 33/50/66, sd 12, 29, 404/4056 | nicht gemessen | nicht gemessen |

Die Gruppenerkennung bleibt in allen Optionen bei 50 von 50 exakt. (Zeilenvergleich gegen die Matrixreihen wie im Variationsbericht wurde für die Prototypen **nicht** gefahren, nur diese Messfälle.)

Befunde:
- **A:** Schwankung 16 bis 93 %, sd 14 bis 20. Das Verhalten ist deterministisch erklärbar, aber für den Nutzer überraschend.
- **B ±0,10:** Anteil eng um 50 % (sd 5 bis 7), aber die Variation bricht bei kleinen Orbitzahlen ein (p6m Größe 2: 25 → 8, p6 Größe 2: 24 → 12, pmm_a0 Größe 3: 32 → 19, dort immer genau 50 %), die Laufzeit steigt auf das 2- bis 8-fache (cmm_a0 Größe 2: 56 → 434 ms).
- **B ±0,20:** schneidet die Extreme ab (Spanne etwa 31/33/37 bis 62/66/68 statt 16 bis 93, sd 9 bis 12), Variation fast unverändert (p6m Größe 2: 25 → 15, sonst innerhalb von zwei bis drei Bildern), Laufzeit etwa wie A. Das ist der beste Kompromiss der Messung.
- **C wie beschrieben** (Abweichung vom Eck-Referenzwert 0 minimieren) bevorzugt möglichst wenig Schwarz: Median 16 bis 25 %, also Bilder, die fast wie das alte Eck-Bild aussehen; dazu Laufzeit bis 20 s je Seed bei Größe 3 (p2 und pmm_a0 Größe 3 nach einer Zeitüberschreitung nicht gemessen). Nicht empfehlenswert.
- **C2** (minimale Abweichung von 50 %) erreicht die engste Streuung (sd 1 bis 2 bei Größe 3), kostet aber ebenfalls 4 bis 8 s je Seed bei Größe 3 und bei Größe 2 nur 8 bis 12 Bilder (p6m, p6). Nicht empfehlenswert in dieser Form.

## 3. Empfehlung
**Option B mit Band ±0,15 bis ±0,20** (gemessen: ±0,10 und ±0,20). Es nimmt die auffälligen Extremfälle (19 % und 94 % Schwarz) weg, erhält die Variation weitgehend (nur p6m und p6 Größe 2 verlieren Bilder, 25 → 15 und 24 → 19) und kostet kaum Laufzeit. Ein engeres Band (±0,10) lohnt nur, wenn Philipp einen nahezu konstanten Anteil verlangt; dann ist mit weniger Bildern bei Größe 2 und längerer Rechenzeit zu rechnen.

Ob Philipp überhaupt einen konstanten Anteil will, ist seine Entscheidung (Abwägung Anteil gegen Variation); die Messung liefert nur die Zahlen. Option A bleibt vertretbar, wenn die Schwankung als Eigenschaft der Mitte-Kachel gewollt ist; dann reicht ein Hinweis in der Dokumentation.

**Geschätzter Aufwand für B:** etwa 3 bis 4 Stunden: Bewertung des Anteils in `trianglePreferred` (Suche und Seed-Nachwahl, 16 Versuche), Test und Matrix-Regression wie beim Variationsfix (Erkennung, Zeilen, Laufzeit), Bericht. **Offener Punkt:** Der Prototyp definiert den „dunklen“ Anteil über die Farbe der Mitte-Kachel und gilt für Motive mit einfarbigen Zuständen; für Motive mit mehrfarbigen Kacheln ist die Maßzahl (etwa Abstand des Farbflächenvektors) noch zu definieren.

## 4. Sichttest-Anleitung für Philipp
**Heute (Stand A):** Philipps Datei, Truchet an, Gruppe p6m, Größe 2, frei: Seed 20 zeigt etwa 19 % Schwarz (fast weiß), Seed 36 etwa 94 % Schwarz (fast schwarz). Dasselbe bei p6 Größe 2 mit Seed 15 (19 %) und Seed 14 (81 %). Das ist erklärt: Die Mitte-Kachel ist ganz schwarz, die Eck-Kachel ganz weiß, der Anteil folgt der Zahl der Mitte-Plätze.
**Nach einer Umsetzung von B:** die beiden Seeds nebeneinander: Soll: ähnliche Schwarzanteile (grob zwischen 35 % und 65 % bei Band ±0,20, zwischen 43 % und 56 % bei ±0,10); Fehlerkriterium: eines der beiden Bilder deutlich überwiegend schwarz oder weiß. Zusätzlich Seed mehrfach wechseln: weiterhin jedes Mal ein anderes Bild (mindestens so viele verschiedene Bilder wie jetzt, bei p6m und p6 Größe 2 mit Einbuße), keine Fehlermeldung, kein spürbar langsameres Umschalten.

## 5. Aufwand und Abweichungen
Aufwand etwa 2,5 Stunden (Zeitbox 2 h, Obergrenze 3 h überschritten nicht). Abweichungen: Option C zusätzlich als C2 (Ziel 50 %) gemessen; C und C2 für p2 und pmm_a0 Größe 3 wegen Laufzeit nicht gemessen; Quadrat nicht gemessen (Messaufbau), Hex nur mit einem Testmotiv; die Matrix-Regression (Zeilen mit besserer oder schlechterer Erkennung) für die Prototypen nicht gefahren; die erste Messung von `kanten` zählte Schwarz als #000000 und zeigte 0 %, sie wurde mit „dunkel = Farbe der Mitte-Kachel“ wiederholt.
