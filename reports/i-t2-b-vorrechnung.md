# I-T2 B1 · Vorrechnung vor dem Bau · 30.11., Fassung 15:25

**Zählweise.** Jede Zelle zeigt „Belegungen mit Mindestsymmetrie G / davon exakt Typ G“. Alle vier Plätze der 2×2-Masche sind unterscheidbar. Untersucht werden ihre orientierten Kachelinhalte, ohne Basis-Überlagerung. Die exakten Typen zerlegen jede Zeile überschneidungsfrei. Ihre Summe ist der linke p1-Wert. Die Mindestspalten können sich überschneiden.

Die Maschenperioden sind (2,0) und (0,2) in Kachelbreiten. Geprüft werden sämtliche gitterverträglichen Achsen- und Zentrumslagen: acht D4-Abbildungen mal vier Verschiebungen. Uneingeschränkte „Untergruppen“ mit beliebig vergrößerter Masche würden eine andere Frage beantworten. Links genügt eine Untergruppe des Belegungsstabilisators vom verlangten Typ mit den beiden Maschenperioden. Rechts wird der ganze Stabilisator anhand seiner primitiven Translationen, Drehungen, Spiegel- und Gleitachsen klassifiziert. Jede Belegung zählt pro Spalte einmal, unabhängig von der Anzahl möglicher Einbettungen.

**Eingaben.** Raute und Gitter-Achteck besitzen je vier Ecklagen, 65k ebenfalls. Die Sechs-Strecken-Geometrie von 65k wurde aus den acht D4-Bildern der tatsächlichen Exportverbindung 1→24 rational geschnitten. Bei Viertelbreite 1 liegen auf der linken und oberen Seite Innenanschlüsse bei ½, rechts und unten bei ⅔ und ¾ (Koordinaten von oben bzw. links). Zusätzlich treffen zwei Segmente die linke obere Ecke. Die nach innen versetzten Dreiecke haben leere Randprofile und vier bzw. acht Zustände. Lage der Eigenachse und die fehlenden Eigenisometrien sind in dieser Platzrechnung vollständig durch die Orientierungsmarker bestimmt. Die Motive sind ausschließlich Rechenproben.

**Kontrolle.** Der erste Tabellenblock reproduziert alle 25 bisherigen Exaktwerte des Plans. Für den Pflichtfall ist bei lückenlosem Anschluss p4 erfüllbar (4/0): vier Belegungen mit einer Vierteldrehung, alle exakt p4m. Im freien Modus sind es 8/0. Das sind Ergebnisse der Platzrechnung, noch keine Detektormessung am gerenderten Export.

**Abweichung an Eckknoten.** Der bisherige Anschlussfilter vergleicht nur das Seiteninnere, siehe `core/truchet.js`, `quarterLayout` (0 < t < 1), und den [Bericht](i-t2.md). A1 beschreibt im Abschnitt „Kanten-Kompatibilität“ die belegten Randpunkte mit 0 ≤ t ≤ 1. Bei der Raute besteht die gezeichnete Linie nur aus einer Diagonale. In der Belegung `0 3 / 3 3` erreicht allein die Diagonale unten rechts die Mitte der Masche. Diese Linie endet dort. Der Planfilter lässt die Belegung im Modus „lückenlos“ zu.

Die drei Tabellen machen die Konsequenzen vergleichbar. Die erste entspricht dem bisherigen Plan. Die zweite verlangt auch an den beiden Enden *jeder einzelnen Seite* paarweise Übereinstimmung. Die dritte fordert im Seiteninneren paarweise Übereinstimmung und an einer belegten Ecke Anschluss aus mindestens einer der drei anderen Kacheln. Damit darf die Linie auch diagonal weiterlaufen. Der Modus „frei“ hat in allen Varianten dieselben Zahlen. Bei der Raute gibt es 16 reine Diagonalenmuster und jeweils 16 unabhängige Wahlen der gefüllten Seite. Alle 16 Diagonalenmuster bestehen die erste Regel, zwei die zweite und acht die dritte.

[Reproduzierbare Vorrechnung](../tools/truchet/plan-table.py), ohne Abhängigkeiten: `python3 tools/truchet/plan-table.py "/Users/flipmac/Downloads/Abgelehntes_Motiv.json"`.

### Seiteninneres · Plan B
| Motiv und Anschluss | p1 | p2 | pm | pg | cm | pmm | pmg | pgg | cmm | p4 | p4m | p4g |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Raute lückenlos | 256/160 | 36/8 | 36/8 | 52/8 | 56/44 | 4/0 | 12/12 | 12/8 | 8/0 | 8/0 | 4/4 | 4/4 |
| Raute frei | 256/160 | 36/8 | 36/8 | 52/8 | 56/44 | 4/0 | 12/12 | 12/8 | 8/0 | 8/0 | 4/4 | 4/4 |
| 65k lückenlos | 4/0 | 4/0 | 4/0 | 0/0 | 4/0 | 4/0 | 0/0 | 0/0 | 4/0 | 4/0 | 4/4 | 0/0 |
| 65k frei | 256/160 | 36/8 | 36/8 | 52/8 | 56/44 | 4/0 | 12/12 | 12/8 | 8/0 | 8/0 | 4/4 | 4/4 |
| Achteck lückenlos | 16/0 | 16/0 | 16/0 | 12/0 | 8/0 | 4/0 | 12/12 | 0/0 | 4/0 | 4/0 | 4/4 | 0/0 |
| Achteck frei | 256/160 | 36/8 | 36/8 | 52/8 | 56/44 | 4/0 | 12/12 | 12/8 | 8/0 | 8/0 | 4/4 | 4/4 |
| Achs-Dreieck lückenlos | 256/144 | 36/16 | 48/36 | 56/40 | 8/0 | 8/4 | 12/4 | 8/0 | 4/4 | 8/8 | 0/0 | 0/0 |
| Achs-Dreieck frei | 256/144 | 36/16 | 48/36 | 56/40 | 8/0 | 8/4 | 12/4 | 8/0 | 4/4 | 8/8 | 0/0 | 0/0 |
| Freies Dreieck lückenlos | 4096/3672 | 168/104 | 120/80 | 232/160 | 16/16 | 8/8 | 16/16 | 24/24 | 0/0 | 16/16 | 0/0 | 0/0 |
| Freies Dreieck frei | 4096/3672 | 168/104 | 120/80 | 232/160 | 16/16 | 8/8 | 16/16 | 24/24 | 0/0 | 16/16 | 0/0 | 0/0 |

### Geschlossene Seiten · paarweise
| Motiv und Anschluss | p1 | p2 | pm | pg | cm | pmm | pmg | pgg | cmm | p4 | p4m | p4g |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Raute lückenlos | 32/0 | 8/0 | 12/0 | 12/0 | 32/24 | 4/0 | 0/0 | 4/0 | 8/0 | 8/0 | 4/4 | 4/4 |
| Raute frei | 256/160 | 36/8 | 36/8 | 52/8 | 56/44 | 4/0 | 12/12 | 12/8 | 8/0 | 8/0 | 4/4 | 4/4 |
| 65k lückenlos | 4/0 | 4/0 | 4/0 | 0/0 | 4/0 | 4/0 | 0/0 | 0/0 | 4/0 | 4/0 | 4/4 | 0/0 |
| 65k frei | 256/160 | 36/8 | 36/8 | 52/8 | 56/44 | 4/0 | 12/12 | 12/8 | 8/0 | 8/0 | 4/4 | 4/4 |
| Achteck lückenlos | 4/0 | 4/0 | 4/0 | 0/0 | 4/0 | 4/0 | 0/0 | 0/0 | 4/0 | 4/0 | 4/4 | 0/0 |
| Achteck frei | 256/160 | 36/8 | 36/8 | 52/8 | 56/44 | 4/0 | 12/12 | 12/8 | 8/0 | 8/0 | 4/4 | 4/4 |
| Achs-Dreieck lückenlos | 256/144 | 36/16 | 48/36 | 56/40 | 8/0 | 8/4 | 12/4 | 8/0 | 4/4 | 8/8 | 0/0 | 0/0 |
| Achs-Dreieck frei | 256/144 | 36/16 | 48/36 | 56/40 | 8/0 | 8/4 | 12/4 | 8/0 | 4/4 | 8/8 | 0/0 | 0/0 |
| Freies Dreieck lückenlos | 4096/3672 | 168/104 | 120/80 | 232/160 | 16/16 | 8/8 | 16/16 | 24/24 | 0/0 | 16/16 | 0/0 | 0/0 |
| Freies Dreieck frei | 4096/3672 | 168/104 | 120/80 | 232/160 | 16/16 | 8/8 | 16/16 | 24/24 | 0/0 | 16/16 | 0/0 | 0/0 |

### Seiteninneres und Anschluss am gemeinsamen Eckknoten
| Motiv und Anschluss | p1 | p2 | pm | pg | cm | pmm | pmg | pgg | cmm | p4 | p4m | p4g |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Raute lückenlos | 128/32 | 36/8 | 36/8 | 52/8 | 56/44 | 4/0 | 12/12 | 12/8 | 8/0 | 8/0 | 4/4 | 4/4 |
| Raute frei | 256/160 | 36/8 | 36/8 | 52/8 | 56/44 | 4/0 | 12/12 | 12/8 | 8/0 | 8/0 | 4/4 | 4/4 |
| 65k lückenlos | 4/0 | 4/0 | 4/0 | 0/0 | 4/0 | 4/0 | 0/0 | 0/0 | 4/0 | 4/0 | 4/4 | 0/0 |
| 65k frei | 256/160 | 36/8 | 36/8 | 52/8 | 56/44 | 4/0 | 12/12 | 12/8 | 8/0 | 8/0 | 4/4 | 4/4 |
| Achteck lückenlos | 16/0 | 16/0 | 16/0 | 12/0 | 8/0 | 4/0 | 12/12 | 0/0 | 4/0 | 4/0 | 4/4 | 0/0 |
| Achteck frei | 256/160 | 36/8 | 36/8 | 52/8 | 56/44 | 4/0 | 12/12 | 12/8 | 8/0 | 8/0 | 4/4 | 4/4 |
| Achs-Dreieck lückenlos | 256/144 | 36/16 | 48/36 | 56/40 | 8/0 | 8/4 | 12/4 | 8/0 | 4/4 | 8/8 | 0/0 | 0/0 |
| Achs-Dreieck frei | 256/144 | 36/16 | 48/36 | 56/40 | 8/0 | 8/4 | 12/4 | 8/0 | 4/4 | 8/8 | 0/0 | 0/0 |
| Freies Dreieck lückenlos | 4096/3672 | 168/104 | 120/80 | 232/160 | 16/16 | 8/8 | 16/16 | 24/24 | 0/0 | 16/16 | 0/0 | 0/0 |
| Freies Dreieck frei | 4096/3672 | 168/104 | 120/80 | 232/160 | 16/16 | 8/8 | 16/16 | 24/24 | 0/0 | 16/16 | 0/0 | 0/0 |
