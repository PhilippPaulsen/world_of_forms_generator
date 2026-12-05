# I-T2 · Plan B · Auftrag vom 30.11., 15:25

**Unterzelle.** A1 § 2.1: Drehgruppe mit K, volle Punktgruppe mit 2K Bildern eines allgemeinen Punktes. Quadrat/Dreieck/Hex haben 4/3/6 Drehbereiche bzw. 8/6/12 Fundamentalsektoren. Das Quadrat nutzt den vollständigen oberen linken Quadranten als Sub-Polygon. Beide Originalachtel gemeinsam unter D4 orientieren, gleiche Bilder modulo Stabilisator zählen. Segmente und sämtliche Teilpolygone rational clippen, freie Schnittknoten gemeinsam referenzieren. Nur ursprüngliche Strecken zeichnen.

**Pflichtfall auf 762b5106 reproduziert.** 1→24, Ordnung 4, Lage 1, 2×2: alle fünf Gruppen melden `noFit`. (0,0)→(4,3) und seine Spiegelbilder liefern u. a. (½,⅜) und (⅓,½) in der Ausgangsmasche. Für reguläre Knoten wäre Ordnung 24 nötig; `core/truchet.js`, Z. 343–347/366, sucht nur bis 12. Schnittpunkte zwischen Gitterknoten sind geometrisch gültig. Mitprüfen: lange, kurze, mittige, schräge, achsenparallele und gekreuzte Verbindungen.

**Vor dem Bau.** Die [Neuberechnung für zwölf Gruppen und beide Anschlussmodi](i-t2-b-vorrechnung.md) bestätigt die bisherigen Exaktwerte unter der bisherigen Eckregel. Philipp hat Regel C freigegeben. Seiteninnere verlangen paarweise Linienenden am gleichen Punkt, belegte Eckknoten Anschluss aus mindestens zwei verschiedenen Kacheln. Das gilt auch an den periodischen Rändern. Die dritte Tabelle der Vorrechnung ist für die Umsetzung maßgeblich.

**2×2, vollständige Planrechnung für orientierte Kachelplätze.** F/A/D = Zustände am freien, achsenparallel bzw. diagonal spiegelfesten Platz. Drehfeste Plätze: hier jeweils 0. Zahlen = Belegungen mit exakt diesem Gruppentyp unter allen Rasterisometrien und periodisch passenden Seitenschnitten (0 = nein). Für den Stepper zählt das sichtbare Ergebnis samt Basislinien und Farben; verdeckte oder zusammenfallende Kanten können die Einstufung ändern.

| Motiv | F/A/D | p1 | p2 | pmm | p4 | p4m |
|---|---:|---:|---:|---:|---:|---:|
| Raute | 4/0/2 | 32 | 8 | 0 | 0 | 4 |
| Pflichtfall 65k | 4/0/2 | 0 | 0 | 0 | 0 | 4 |
| Gitter-Achteck, Ecken bei ¼ gekappt | 4/0/2 | 0 | 0 | 0 | 0 | 4 |
| Innenliegendes gleichschenkliges Dreieck, vertikale Eigenachse | 4/2/0 | 144 | 16 | 4 | 8 | 0 |
| Freies ungleichseitiges Dreieck im Viertel | 8/0/0 | 3672 | 104 | 8 | 16 | 0 |

Alle Platzstabilisatoren müssen den Inhalt erhalten. Nähte lassen bei 65k nur 4/256 Belegungen zu (alle p4m), beim Achteck 16/256 (12 pmg, 4 p4m). Bei der Raute ergibt `3 0 / 1 2` **p4g**: (x,y) ↦ (1−x,y+1) gleitet um eine Kachelbreite; durch das vierzählige Zentrum läuft keine Spiegelachse. Separater Drehlagen- und Fülltest.

**Gruppenziel** (A1-Gruppentabellen und [P‑T-Erreichbarkeit](../../truchet-worktree/proto/truchet/BERICHT.md)). R = p1, p2, pm, pg, cm, pmm, pmg, pgg, cmm. Rechteckige Unterperioden existieren auch im 60°-Gitter. Im Quadrat entfallen Drehordnungen 3/6, im Hex- und Dreiecksgitter Ordnung 4.

| Form | Geometrisch möglich | Fehlend gegenüber I-T1 |
|---|---|---|
| Quadrat | R + p4, p4m, p4g (12) | Von 7 auf 12: pm, pg, cm, pmg, cmm. Im Viertelmodus (5) zusätzlich pgg, p4g. |
| Hex | R + p3, p3m1, p31m, p6, p6m (14) | Von 5 auf 14: alle neun aus R. |
| Dreieck | p2, pmm, pmg, pgg, cmm, p6, p6m (7) | Keine. Up/Down erzwingt eine Halbwendung; mit 120° folgt Drehordnung 6. |

**Umsetzung gemäß Auftrag.** Die gewählte Gruppe ist Mindestsymmetrie. Pro Platzbahn einen Zustand wählen, alle Platzstabilisatoren und periodischen Nähte berücksichtigen. Standard „lückenlos“, zusätzlich „frei“. Kleine Suchen für Negativbeweise abschließen; bei großen Maschen konstruktiv einen Zeugen suchen. Die Leiste zeigt gewählte und erkannte Gruppe. Eine Beispielbelegung belegt „erfüllbar“. Eine abgeschlossene erfolglose Prüfung belegt „geometrisch nicht erfüllbar“ samt Begründung. Bei einer Ressourcengrenze lautet der Status „nicht nachgewiesen“.

**Größe und erste Abnahme.** Ganze Seitenzahlen ab 2. Bei 6, 8 und 16 je Gruppe mit einfachem und komplexem Motiv Polygonanzahl, Skalierung, Suchzeit, Canvas-/SVG-Zeit und PNG-/SVG-Bytes messen. Budgetwarnung ab 8 000. Freie Schnittknoten umgehen die reine Gitterordnung (12, Hex-Lage 2: 9). Erste App-Fälle sind 65k und freies Motiv bei 2×2 mit p1/p4, bei 65k zusätzlich mit freiem Anschluss. Danach Bericht, Startbefehl, URL, Screenshots und Stopp für Philipps Sichttest.
