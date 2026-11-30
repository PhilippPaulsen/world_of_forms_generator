# I-T2 B · Quadrat-Truchet zum Sichttest

Der Pflichtfall **65k** lässt sich jetzt mit der tatsächlichen Verbindung **1→24** zeichnen. Bei 2×2 und Seed 5 ergibt die Wahl **p4** mit lückenlosem Anschluss **p4m**, mit freiem Anschluss **p4**. Das freie, ungleichseitige Dreieck ergibt mit derselben Gruppenwahl **p4**. Basislinien und Truchet waren in diesen Prüfungen gemeinsam sichtbar.

## Lokal ausprobieren

[65k öffnen](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=square&ordnung=4&lage=1&group=4%2A&lines=65k&size=5x5) · [Raute öffnen](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=square&ordnung=2&lage=1&group=4%2A&lines=22d&size=4x4)

1. In der erweiterten Ansicht die Ebenenbedienung öffnen und **Truchet** neben **Morph** einschalten. Zum Vergleich mit den Bildern die Basisflächen und Knotenpunkte ausblenden. Oben als Basisgröße für 65k **5**, für die Raute **4** einstellen.
2. Unter dem Canvas **Masche 2**, **Seed 5** und **p4** wählen. Zwischen **lückenlos** und **frei** wechseln. Der Pfeil im Gruppennamen verbindet die gewählte Mindestsymmetrie mit der erkannten Gruppe.
3. Für das freie Testmotiv ein Quadrat der Ordnung **8**, Lage **1**, ohne Quellsymmetrie verwenden. Gezählt ab der linken oberen Ecke mit (0,0) die Gitterpunkte **(1,1) → (3,1) → (1,2) → (1,1)** verbinden. Bei 2×2 ist **p4m** ausgegraut. Der Tooltip erklärt den fehlenden spiegelinvarianten Zustand.

Falls der Server neu gestartet werden muss, diesen Befehl im Terminal ausführen.

```sh
python3 -m http.server 18775 --bind 127.0.0.1 --directory "/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree"
```

## Erste Abnahme am App-Output

Chrome **158.0.8127.37**, Viewport **1200 × 900**, DPR **1**, Canvas **600 × 600**, Masche **2×2**, Seed **5**. Für 65k setzte der Browserlauf die Quellverbindung 1→24 ausdrücklich. Der App-Link verwendet den geometrisch äquivalenten Katalogvertreter unter 4*. Die Originaldatei aus Downloads stand beim Abschlusslauf nicht mehr zur Verfügung. Die geprüfte Geometrie folgt dem Exportbefund der Vorrechnung. Der Browserlauf prüft keinen erneuten Dateiimport und keine Farbtreue zum Originalexport.

| Motiv | Anschluss | Wahl | Erkannte Gruppe | App-Screenshot |
|---|---|---|---|---|
| 65k | lückenlos | p1 | **pmm** | [Bild](../tools/truchet/nachweise/i-t2-b/65k-p1-lueckenlos.png) |
| 65k | lückenlos | p4 | **p4m** | [Bild](../tools/truchet/nachweise/i-t2-b/65k-p4-lueckenlos.png) |
| 65k | frei | p1 | **p1** | [Bild](../tools/truchet/nachweise/i-t2-b/65k-p1-frei.png) |
| 65k | frei | p4 | **p4** | [Bild](../tools/truchet/nachweise/i-t2-b/65k-p4-frei.png) |
| Freies Dreieck | lückenlos | p1 | **p1** | [Bild](../tools/truchet/nachweise/i-t2-b/frei-p1-lueckenlos.png) |
| Freies Dreieck | lückenlos | p4 | **p4** | [Bild](../tools/truchet/nachweise/i-t2-b/frei-p4-lueckenlos.png) |
| Raute | lückenlos | p1 | **cm** | [Bild](../tools/truchet/nachweise/i-t2-b/raute-p1-lueckenlos.png) |
| Raute | lückenlos | p4 | **p4g** | [Bild](../tools/truchet/nachweise/i-t2-b/raute-p4-lueckenlos.png) |

Der Compiler prüft die acht Quadrat-Isometrien und ganzzahlige Kachelverschiebungen auf den periodischen Linien und farblich unterschiedenen Teilpolygonen einschließlich der sichtbaren Basis. Bei ungeradem M verwendet er die gemeinsame Periode von Basis und Ergebnisebene. In allen acht Tabellenfällen ergab eine separate Stichprobe am gerasterten SVG denselben Gruppentyp. Dafür wurde die mittlere Masche vierfach aufgelöst. Je Isometrie wurden die Grauwerte von Pixeln mit stabiler Nachbarschaft verglichen. Alle 32 Rasterisometrien der 2×2-Masche wurden untersucht. Die spätere Vektorprüfung jeder Linie und jeder sichtbaren Farbfläche, auch bei Überdeckung, ist Gegenstand von Schritt D. [Einzelwerte der SVG-Stichprobe](../tools/truchet/nachweise/i-t2-b/svg-stichprobe.json)

**Orakel.** Die Raute in der Belegung `3 0 / 1 2` erfüllt Regel C. Die Diagonalen schneiden die Seiten ausschließlich an den Ecken. Von den vier verschiedenen Eckknoten der periodischen Masche treffen zwei auf jeweils vier Kacheln mit Linienende und zwei auf keine. Eine Vierteldrehung und Gleitspiegelungen erhalten das Muster. Durch das vierzählige Zentrum verläuft keine Spiegelachse. Der Typ ist **p4g**. Mit Auto-Fill aus und an trifft (281,236) die Füllung, (318,236) bleibt frei, jeweils in Canvas und SVG. [Drehlagen, Farben und Prüfpunkte](../tools/truchet/nachweise/i-t2-b/orakel.json)

Die SVG-Stichprobe lässt sich mit einem separaten Test-Chrome über dessen lokalen DevTools-Port wiederholen. [Browsertest mit Aufruf](../tools/truchet/quarter-b-browser.mjs)

## Ausschnitt und Anschluss

Der Compiler schneidet jede gezeichnete Strecke und jede ermittelte Teilfläche am oberen linken Quadranten. Gitterknoten werden aus ihren Sechstelzählern übernommen. Freie Quellkoordinaten gehen als Dezimalbrüche ein. Die App liefert neu gefundene Flächenknoten in Pixelkoordinaten. Zur Zuordnung ihrer Trägergeraden verwendet der Compiler einen numerischen Abstandstest, deren Schnitt und das anschließende Clipping berechnet er rational. Beim Schneiden konkaver Flächen können mehrere Polygone entstehen. Linien werden ausschließlich aus den ursprünglichen Segmenten geschrieben. Ein rationaler Schnittpunkt erhält auf der Ergebnisebene eine gemeinsame Knoten-ID.

65k liefert sechs geclippte Strecken pro Viertel. Dazu gehören die Punkte (½,⅜) und (⅓,½) der Ausgangsmasche. In der 2×2-Masche entstehen 24 Strecken und 24 Teilpolygone. Der Knotentest prüft die exakten Brüche und die Eindeutigkeit der IDs. Zusätzliche Browserproben umfassten ein Gitter-Achteck, ein achsensymmetrisches Dreieck sowie ein Rechteck mit zwei sich kreuzenden Diagonalen.

**Lückenlos** verlangt im Seiteninneren für jedes Linienende ein Gegenstück an derselben Stelle, inklusive seiner Vielfachheit. Eine belegte Ecke verlangt Enden aus mindestens zwei verschiedenen Kacheln. Beides gilt über den Maschenrand hinweg. **Frei** hebt diese Anschlussprüfung auf. In beiden Modi muss eine einzige Orientierung den ganzen Inhalt jeder Kachel bestimmen. Die Suche behandelt gemeinsam bewegte Plätze als Bahn und prüft die Stabilisatoren.

**Status in der Leiste.** Ein gefundener Zeuge belegt „erfüllbar“. „Geometrisch nicht erfüllbar“ setzt eine abgeschlossene Prüfung ohne passenden Zustand oder Nahtanschluss voraus. Meldungen zu erschöpfter Suche, Rechenbudget oder unbestätigter Symmetrie mit der sichtbaren Basis lauten „nicht nachgewiesen“. Bei 2×2 wird der Suchraum bei Bedarf vollständig durchlaufen. Größere Maschen verwenden begrenzte Rückwärtssuche und bei geradem M auch wiederholte kleine Zeugen. Als Rechengrenzen für diesen Prototyp wurden 1 024 Plätze und 20 000 Linien plus Teilpolygone je Masche gesetzt. Die Leiste meldet die Überschreitung. Hinzu kommt die bestehende Sitzungsgrenze von 5 000 freien Knoten je Ebene. Die Gitterordnung ist auf 12 begrenzt, zusätzliche Punkte sind freie Knoten. [Status, Session-Rundlauf und weitere Motive](../tools/truchet/nachweise/i-t2-b/bedienung.json)

## Vorrechnung für Regel C

Jedes Zahlenpaar zählt **G-invariante Belegungen / davon exakt G** am orientierten Kachelraster. Die zehn Zeilen betreffen 2×2 ohne überlagerte Basis. Bei 65k ergeben alle vier lückenlosen Belegungen für sich p4m. Basislinien können einen Teil dieser Symmetrie brechen, wie der erste Screenshot zeigt. [Herleitung und historische Vergleichstabellen](i-t2-b-vorrechnung.md)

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


## Größe und Renderkosten

Alle fünf Gruppen lieferten für beide Motive bei 6×6, 8×8 und 16×16 im Modus „lückenlos“ eine Beispielbelegung. Die 30 Einzelmessungen enthalten gewählte und erkannte Gruppe, Suchzeit, Canvas-Zeit mit Pixelauslese, Zeit zur SVG-Erzeugung, PNG-Kodierzeit und beide Ausgabegrößen. Die folgenden Einzelwerte für p4 stammen aus demselben lokalen Browserlauf. Die Suchzeit erfasst die Suche für die gewählte Gruppe. „0,0 ms“ liegt unter der Zeitauflösung. [Messwerte aller fünf Gruppen](../tools/truchet/nachweise/i-t2-b/browser.json)

| Motiv | M | Kachel / Masche in px | Flächen je Masche | Budget im Canvas | Polygone im SVG | Suche ms | Canvas ms | SVG ms | PNG Bytes | SVG Bytes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 65k | 6 | 60 / 360 | 216 | 1944 | 17496 | 0,0 | 18,2 | 15,6 | 114725 | 2577980 |
| 65k | 8 | 60 / 480 | 384 | 3456 | 31104 | 0,0 | 31,2 | 29,7 | 150116 | 4589948 |
| 65k | 16 | 60 / 960 | 1536 | 1536 | 124416 | 0,3 | 170,6 | 200,0 | 150116 | 18547148 |
| raute | 6 | 75 / 450 | 36 | 324 | 2916 | 0,1 | 3,8 | 2,9 | 50910 | 455091 |
| raute | 8 | 75 / 600 | 64 | 64 | 5184 | 0,1 | 5,5 | 5,1 | 50033 | 779865 |
| raute | 16 | 75 / 1200 | 256 | 256 | 20736 | 0,3 | 21,3 | 21,7 | 59381 | 3024843 |

Die Kachel behält die halbe Breite der Ausgangsmasche. Bei M = 16 nutzt die Ebene die Gitterordnung 12 und freie Schnittknoten. Das Canvas-Budget multipliziert Flächen je Masche mit der Anzahl angeschnittener Maschen. Der SVG-Zeichenweg schreibt auch Polygone außerhalb des sichtbaren Ausschnitts. Bei 65k und 16×16 entstehen dadurch rund 18,6 MB SVG. Mit Basisgröße 9 greift die Budgetwarnung bei 1 536 × 9 = **13 824**. [Warnprobe](../tools/truchet/nachweise/i-t2-b/budget.json)

## Regression und Schutz

- Truchet aus, 30 Szenen je bei DPR 1 und 2 im selben Chrome. **60/60 PNG-Dateien bytegleich** zum Worktree auf `114a100a`. Der SVG-Export ist bytegleich, 48 552 Bytes, SHA-256 `f7721162d4b197e82bb05c66a33db6c66808d4098026e59a9751f1983ae901fc`. [Referenz-Hashes](../tools/truchet/nachweise/i-t2-b/truchet-aus.json)
- Haarlinien am Canvas mit ausgeblendeten Linien und zugewiesener Farbe #206090. **0/127** Zeilen abweichend, maximaler Kanalunterschied 0. [Messung](../tools/truchet/nachweise/i-t2-b/haarlinien.json)
- **13/13** gezielte Node-Tests für Compiler, Regel C, rationale Schnitte, Rotation, Session und I-T2-Rendererschutz. Der I-T2-Schutztest darin besteht **2/2** gegen `114a100a`. Der Seed-Browsertest bestätigt gleiche Bilder nach Enter, Maus- und Tastaturpfeilen. Beim Session-Rundlauf mit freiem Anschluss blieb das SVG identisch.
- Der historische I-T1-Schutztest meldet **0/2** wie vereinbart. Seine Pfadliste stammt aus I-T1, sein Bytevergleich nennt `core/tiling.js`. Der Rendereranschluss entspricht dem bereits für I-T2 genehmigten Stand. [Wörtliche Testausgabe](../tools/truchet/nachweise/i-t2-b/i-t1-schutz.txt)

```text
guard: changes against 114a100a: FAIL
  changed:   core/tiling.js
  changed:   core/truchet.js
```

```text
guard: changes against b3651870: FAIL
  changed:   core/session-apply.js
  changed:   core/session.js
  changed:   core/tiling.js
  changed:   core/truchet.js
```

Die Implementierung für diesen Schritt liegt in `core/truchet.js`, `ui-truchet.js`, `ui-i18n.js` und `index.html`. Ausgangsstand war `762b5106` auf `feature/truchet-quarter`. Für den Sichttest bleibt die Basisfüllung manuell schaltbar. Die Übernahme aller Auto-Fill-Farben und die automatische Ausblendung der Basisfüllung gehören zu Schritt C. Der nächste Schritt wartet auf Philipps Rückmeldung.
