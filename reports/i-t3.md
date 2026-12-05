# I-T3 · Quadratgruppen im Sichttest

**2 016 geprüfte Fälle** mit vier Motiven, 28 Varianten, 2×2, 4×4 und 8×8, lückenlosem und freiem Anschluss sowie Seeds 5, 17 und 31. Für jede Variante gibt es einen lückenlosen Bildbeleg mit Raute und mit dem Originalmotiv 65k. Die Basis war sichtbar. Im zweifarbigen Motiv enthält die Ergebnisebene bei sämtlichen 444 gefundenen Belegungen die zugewiesenen Farben Rot (#c81e28) und Blau (#1432d7). Bei 65k bleiben die schwarzen und weißen Zuweisungen des Original-Fixtures in allen 396 erzeugten Ergebnissen erhalten.

## Lokal ansehen

[App mit 65k](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=square&ordnung=4&lage=1&group=4%2A&lines=65k&size=5x5) · [App mit Raute](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=square&ordnung=2&lage=1&group=4%2A&lines=22d&size=5x5)

In der erweiterten Ebenenansicht Truchet neben Morph einschalten. **Gruppe** und **Orientierung** lassen sich getrennt mit den Pfeilen und den Auswahlfeldern bedienen. Für den direkten Vergleich mit einem Screenshot Basisgröße 5 wählen und dessen Maschengröße, Seed und Anschluss übernehmen. Die Kataloglinks laden die Liniengeometrie. Der automatisierte 65k-Sichtbeleg verwendet zusätzlich die Original-Farbzuweisungen. [Original-Fixture](../tools/truchet/fixtures/Abgelehntes_Motiv.json)

```sh
python3 -m http.server 18775 --bind 127.0.0.1 --directory "/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree"
```

## Abnahme je Variante

**Bestanden** umfasst bestätigte Beispiele und bewiesene Ausschlüsse. Die Spalten „Zeuge“ und „Ausschluss“ schlüsseln diese Zahl auf. **Offen** bedeutet „nicht nachgewiesen“. Hier endete die konstruktive Suche ohne Zeugen und ohne Ausschlussbeweis. Die Buchstaben h/v/d1/d2 bezeichnen die feste Richtung am Canvas, d1 verläuft ↘ und d2 ↗. s/d bezeichnen das achsenparallele bzw. diagonale Paar. Die Bildlinks nennen Maschengröße und Seed.

| Variante | Fälle | Bestanden | Zeuge | Ausschluss | Nicht bestanden | Offen | Raute | 65k |
|---|---:|---:|---:|---:|---:|---:|---|---|
| p1 | 72 | 72 | 72 | 0 | 0 | 0 | [2×2 · 5](../tools/truchet/nachweise/i-t3/raute-p1.png) | [2×2 · 5](../tools/truchet/nachweise/i-t3/65k-p1.png) |
| p2 | 72 | 72 | 72 | 0 | 0 | 0 | [2×2 · 5](../tools/truchet/nachweise/i-t3/raute-p2.png) | [2×2 · 5](../tools/truchet/nachweise/i-t3/65k-p2.png) |
| pm_h | 72 | 72 | 72 | 0 | 0 | 0 | [2×2 · 5](../tools/truchet/nachweise/i-t3/raute-pm_h.png) | [2×2 · 5](../tools/truchet/nachweise/i-t3/65k-pm_h.png) |
| pm_v | 72 | 72 | 72 | 0 | 0 | 0 | [2×2 · 5](../tools/truchet/nachweise/i-t3/raute-pm_v.png) | [2×2 · 5](../tools/truchet/nachweise/i-t3/65k-pm_v.png) |
| pm_d1 | 72 | 72 | 36 | 36 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pm_d1.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pm_d1.png) |
| pm_d2 | 72 | 71 | 41 | 30 | 0 | 1 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pm_d2.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pm_d2.png) |
| pg_h | 72 | 72 | 60 | 12 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pg_h.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pg_h.png) |
| pg_v | 72 | 72 | 60 | 12 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pg_v.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pg_v.png) |
| pg_d1 | 72 | 72 | 60 | 12 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pg_d1.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pg_d1.png) |
| pg_d2 | 72 | 72 | 60 | 12 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pg_d2.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pg_d2.png) |
| cm_h | 72 | 71 | 59 | 12 | 0 | 1 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-cm_h.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-cm_h.png) |
| cm_v | 72 | 72 | 60 | 12 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-cm_v.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-cm_v.png) |
| cm_d1 | 72 | 72 | 54 | 18 | 0 | 0 | [2×2 · 5](../tools/truchet/nachweise/i-t3/raute-cm_d1.png) | [2×2 · 5](../tools/truchet/nachweise/i-t3/65k-cm_d1.png) |
| cm_d2 | 72 | 72 | 54 | 18 | 0 | 0 | [2×2 · 5](../tools/truchet/nachweise/i-t3/raute-cm_d2.png) | [2×2 · 5](../tools/truchet/nachweise/i-t3/65k-cm_d2.png) |
| pmm_s | 72 | 72 | 72 | 0 | 0 | 0 | [2×2 · 5](../tools/truchet/nachweise/i-t3/raute-pmm_s.png) | [2×2 · 5](../tools/truchet/nachweise/i-t3/65k-pmm_s.png) |
| pmm_d | 72 | 60 | 24 | 36 | 0 | 12 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pmm_d.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pmm_d.png) |
| pmg_h | 72 | 72 | 60 | 12 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pmg_h.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pmg_h.png) |
| pmg_v | 72 | 72 | 60 | 12 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pmg_v.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pmg_v.png) |
| pmg_d1 | 72 | 60 | 24 | 36 | 0 | 12 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pmg_d1.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pmg_d1.png) |
| pmg_d2 | 72 | 72 | 42 | 30 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pmg_d2.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pmg_d2.png) |
| pgg_s | 72 | 72 | 60 | 12 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pgg_s.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pgg_s.png) |
| pgg_d | 72 | 60 | 36 | 24 | 0 | 12 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-pgg_d.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-pgg_d.png) |
| cmm_s | 72 | 72 | 48 | 24 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-cmm_s.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-cmm_s.png) |
| cmm_d | 72 | 72 | 54 | 18 | 0 | 0 | [2×2 · 5](../tools/truchet/nachweise/i-t3/raute-cmm_d.png) | [2×2 · 5](../tools/truchet/nachweise/i-t3/65k-cmm_d.png) |
| p4 | 72 | 72 | 72 | 0 | 0 | 0 | [2×2 · 5](../tools/truchet/nachweise/i-t3/raute-p4.png) | [2×2 · 5](../tools/truchet/nachweise/i-t3/65k-p4.png) |
| p4m | 72 | 72 | 54 | 18 | 0 | 0 | [2×2 · 5](../tools/truchet/nachweise/i-t3/raute-p4m.png) | [2×2 · 5](../tools/truchet/nachweise/i-t3/65k-p4m.png) |
| p4g_s | 72 | 60 | 36 | 24 | 0 | 12 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-p4g_s.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-p4g_s.png) |
| p4g_d | 72 | 72 | 42 | 30 | 0 | 0 | [4×4 · 5](../tools/truchet/nachweise/i-t3/raute-p4g_d.png) | [4×4 · 5](../tools/truchet/nachweise/i-t3/65k-p4g_d.png) |
| **Gesamt** | 2016 | 1966 | 1516 | 450 | 0 | 50 | | |

**Fehlfälle:** Keine.

Der Vektorvergleich bestätigt für jeden Zeugen die Erzeuger der gewählten Variante sowohl am Gesamtbild als auch an der isoliert exportierten Ergebnisebene. In sechs 2×2-Rautenfällen erhält unter anderem (x,y) ↦ (−x+1,5; −y+0,5) das sichtbare Muster. Dadurch ergibt sich im Gesamtbild **cmm_d**. Der Ebenenbeitrag allein zeigt parallele Streifen mit kontinuierlicher Verschiebbarkeit entlang der 45°-Richtung. Die Rasteruntergruppe dieses Beitrags ist pmg_d2. Die maschinenlesbare Tabelle trennt beide Befunde und nennt Zusatzoperationen und offene Fälle. [Detektortabelle](../tools/truchet/nachweise/i-t3/detektortabelle.csv)

**Prüfverfahren.** Unabhängige Auswertung der Linienpfade und farbigen Polygone aus den echten gekachelten SVGs. Überlagerungen werden in Zeichenreihenfolge aufgelöst. Die Prüfung umfasst die acht Orientierungen des festen Quadratrasters. Neben ganzzahligen Verschiebungen werden aus Linienknoten und Farbeckpunkten Kandidaten für zusätzliche gebrochene Verschiebungen bestimmt und an den Vektorflächen geprüft. Der SVG-Export rundet auf 0,01 Pixel. Für den Geometrievergleich gelten 0,0004 Kachelbreiten Hausdorff-Abstand und 0,002 Kachelbreiten Längendifferenz pro Linienmenge und höchstens 0,00025 Kachelflächen Farbdifferenz pro Farbe und Kachel. Die Erkennung in der App untersucht für das zusammengesetzte Bild zusätzlich halbe Kachelversätze. Ihr Befund stimmt in sämtlichen erzeugten Abnahmefällen mit dem unabhängigen Detektor überein. Für andere Motive mit feineren Unterperioden bleibt die Exportprüfung maßgeblich. [Vektortest](../tools/truchet/i-t3-detektor.py)

**Bestandsprüfungen.** 280/280 orientierte Zahlenpaare der 2×2-Vorrechnung, 13/13 gezielte Node-Tests einschließlich I-T2-Schutz 2/2. Browsertests für Maus und Tastatur an beiden Steppern, richtungsabhängige Sperren, Erhalt oder Wechsel der Orientierung und Session-Rundlauf mit pg_v einschließlich SVG-Gleichheit. Die browserbasierten I-T2-Gruppen- und Seedprüfungen bestehen. Truchet aus ist bei allen 60 PNG-Dateien und beim SVG-Export bytegleich zu 114a100a. Haarlinienprobe 0/127 bei ausgeblendeten Linien. Chrome 158.0.8127.37, Sichtbelege 1200×940, DPR 1, PNG-Vergleich 1200×900, DPR 1 und 2. [Pixel- und SVG-Hashes](../tools/truchet/nachweise/i-t3/truchet-aus.json) · [Haarlinien](../tools/truchet/nachweise/i-t3/haarlinien.json)

<details><summary>Wörtliche Guard-Ausgaben</summary>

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

</details>

<details><summary>Historischer I-T1-Schutztest · erwarteter Konflikt</summary>

Seine Pfadliste stammt aus I-T1. Der zweite Test beanstandet den bereits genehmigten Zeichenanschluss in core/tiling.js. Der I-T2-Schutztest prüft diesen Anschluss bytegenau. [Ungekürztes Originalprotokoll](../tools/truchet/nachweise/i-t3/i-t1-schutz.txt)

```text
TAP version 13
# Subtest: Geänderte Pfade gegen die freigegebene Prüfbasis
not ok 1 - Geänderte Pfade gegen die freigegebene Prüfbasis
  ---
  duration_ms: 24.145
  type: 'test'
  location: '/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree/tools/truchet/protection.test.cjs:18:1'
  failureType: 'testCodeFailure'
  error: |-
    Expected values to be strictly deep-equal:
    + actual - expected
    
    + [
    +   'core/tiling.js',
    +   'reports/i-t2-b-vorrechnung.md',
    +   'reports/i-t2-b.md',
    +   'reports/i-t2-plan-b.md',
    +   'reports/i-t2.md',
    +   'tools/truchet/nachweise/i-t2-b/65k-p1-frei.png',
    +   'tools/truchet/nachweise/i-t2-b/65k-p1-lueckenlos.png',
    +   'tools/truchet/nachweise/i-t2-b/65k-p4-frei.png',
    +   'tools/truchet/nachweise/i-t2-b/65k-p4-lueckenlos.png',
    +   'tools/truchet/nachweise/i-t2-b/bedienung.json',
    +   'tools/truchet/nachweise/i-t2-b/browser.json',
    +   'tools/truchet/nachweise/i-t2-b/budget.json',
    +   'tools/truchet/nachweise/i-t2-b/frei-p1-lueckenlos.png',
    +   'tools/truchet/nachweise/i-t2-b/frei-p4-lueckenlos.png',
    +   'tools/truchet/nachweise/i-t2-b/haarlinien.json',
    +   'tools/truchet/nachweise/i-t2-b/i-t1-schutz.txt',
    +   'tools/truchet/nachweise/i-t2-b/orakel.json',
    +   'tools/truchet/nachweise/i-t2-b/raute-p1-lueckenlos.png',
    +   'tools/truchet/nachweise/i-t2-b/raute-p4-lueckenlos.png',
    +   'tools/truchet/nachweise/i-t2-b/svg-stichprobe.json',
    +   'tools/truchet/nachweise/i-t2-b/truchet-aus.json',
    +   'tools/truchet/nachweise/i-t2/aus-pixelvergleich.json',
    +   'tools/truchet/nachweise/i-t2/haarlinien.json',
    +   'tools/truchet/nachweise/i-t2/haarlinien.png',
    +   'tools/truchet/nachweise/i-t2/messung.json',
    +   'tools/truchet/nachweise/i-t2/p1-2x2.png',
    +   'tools/truchet/nachweise/i-t2/p1-4x4.png',
    +   'tools/truchet/nachweise/i-t2/p2-2x2.png',
    +   'tools/truchet/nachweise/i-t2/p2-4x4.png',
    +   'tools/truchet/nachweise/i-t2/p4-2x2.png',
    +   'tools/truchet/nachweise/i-t2/p4-4x4.png',
    +   'tools/truchet/nachweise/i-t2/p4m-2x2.png',
    +   'tools/truchet/nachweise/i-t2/p4m-4x4.png',
    +   'tools/truchet/nachweise/i-t2/pmm-2x2.png',
    +   'tools/truchet/nachweise/i-t2/pmm-4x4.png',
    +   'tools/truchet/plan-table.py',
    +   'tools/truchet/quarter-b-browser.mjs',
    +   'tools/truchet/quarter-b.test.cjs',
    +   'tools/truchet/quarter-protection.test.cjs',
    +   'tools/truchet/seed-browser.mjs',
    +   'reports/i-t3-plan.md',
    +   'reports/i-t3-vorrechnung.md',
    +   'reports/i-t3.md',
    +   'tools/truchet/fixtures/Abgelehntes_Motiv.json',
    +   'tools/truchet/i-t3-browser.mjs',
    +   'tools/truchet/i-t3-detektor.py',
    +   'tools/truchet/i-t3-stepper.mjs',
    +   'tools/truchet/i-t3-vorrechnung.cjs',
    +   'tools/truchet/nachweise/i-t3/65k-cm_d1.png',
    +   'tools/truchet/nachweise/i-t3/65k-cm_d2.png',
    +   'tools/truchet/nachweise/i-t3/65k-cm_h.png',
    +   'tools/truchet/nachweise/i-t3/65k-cm_v.png',
    +   'tools/truchet/nachweise/i-t3/65k-cmm_d.png',
    +   'tools/truchet/nachweise/i-t3/65k-cmm_s.png',
    +   'tools/truchet/nachweise/i-t3/65k-p1.png',
    +   'tools/truchet/nachweise/i-t3/65k-p2.png',
    +   'tools/truchet/nachweise/i-t3/65k-p4.png',
    +   'tools/truchet/nachweise/i-t3/65k-p4g_d.png',
    +   'tools/truchet/nachweise/i-t3/65k-p4g_s.png',
    +   'tools/truchet/nachweise/i-t3/65k-p4m.png',
    +   'tools/truchet/nachweise/i-t3/65k-pg_d1.png',
    +   'tools/truchet/nachweise/i-t3/65k-pg_d2.png',
    +   'tools/truchet/nachweise/i-t3/65k-pg_h.png',
    +   'tools/truchet/nachweise/i-t3/65k-pg_v.png',
    +   'tools/truchet/nachweise/i-t3/65k-pgg_d.png',
    +   'tools/truchet/nachweise/i-t3/65k-pgg_s.png',
    +   'tools/truchet/nachweise/i-t3/65k-pm_d1.png',
    +   'tools/truchet/nachweise/i-t3/65k-pm_d2.png',
    +   'tools/truchet/nachweise/i-t3/65k-pm_h.png',
    +   'tools/truchet/nachweise/i-t3/65k-pm_v.png',
    +   'tools/truchet/nachweise/i-t3/65k-pmg_d1.png',
    +   'tools/truchet/nachweise/i-t3/65k-pmg_d2.png',
    +   'tools/truchet/nachweise/i-t3/65k-pmg_h.png',
    +   'tools/truchet/nachweise/i-t3/65k-pmg_v.png',
    +   'tools/truchet/nachweise/i-t3/65k-pmm_d.png',
    +   'tools/truchet/nachweise/i-t3/65k-pmm_s.png',
    +   'tools/truchet/nachweise/i-t3/detektortabelle.csv',
    +   'tools/truchet/nachweise/i-t3/haarlinien.json',
    +   'tools/truchet/nachweise/i-t3/i-t1-schutz.txt',
    +   'tools/truchet/nachweise/i-t3/raute-cm_d1.png',
    +   'tools/truchet/nachweise/i-t3/raute-cm_d2.png',
    +   'tools/truchet/nachweise/i-t3/raute-cm_h.png',
    +   'tools/truchet/nachweise/i-t3/raute-cm_v.png',
    +   'tools/truchet/nachweise/i-t3/raute-cmm_d.png',
    +   'tools/truchet/nachweise/i-t3/raute-cmm_s.png',
    +   'tools/truchet/nachweise/i-t3/raute-p1.png',
    +   'tools/truchet/nachweise/i-t3/raute-p2.png',
    +   'tools/truchet/nachweise/i-t3/raute-p4.png',
    +   'tools/truchet/nachweise/i-t3/raute-p4g_d.png',
    +   'tools/truchet/nachweise/i-t3/raute-p4g_s.png',
    +   'tools/truchet/nachweise/i-t3/raute-p4m.png',
    +   'tools/truchet/nachweise/i-t3/raute-pg_d1.png',
    +   'tools/truchet/nachweise/i-t3/raute-pg_d2.png',
    +   'tools/truchet/nachweise/i-t3/raute-pg_h.png',
    +   'tools/truchet/nachweise/i-t3/raute-pg_v.png',
    +   'tools/truchet/nachweise/i-t3/raute-pgg_d.png',
    +   'tools/truchet/nachweise/i-t3/raute-pgg_s.png',
    +   'tools/truchet/nachweise/i-t3/raute-pm_d1.png',
    +   'tools/truchet/nachweise/i-t3/raute-pm_d2.png',
    +   'tools/truchet/nachweise/i-t3/raute-pm_h.png',
    +   'tools/truchet/nachweise/i-t3/raute-pm_v.png',
    +   'tools/truchet/nachweise/i-t3/raute-pmg_d1.png',
    +   'tools/truchet/nachweise/i-t3/raute-pmg_d2.png',
    +   'tools/truchet/nachweise/i-t3/raute-pmg_h.png',
    +   'tools/truchet/nachweise/i-t3/raute-pmg_v.png',
    +   'tools/truchet/nachweise/i-t3/raute-pmm_d.png',
    +   'tools/truchet/nachweise/i-t3/raute-pmm_s.png',
    +   'tools/truchet/nachweise/i-t3/truchet-aus.json'
    + ]
    - []
    
  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  expected:
  actual:
    0: 'core/tiling.js'
    1: 'reports/i-t2-b-vorrechnung.md'
    2: 'reports/i-t2-b.md'
    3: 'reports/i-t2-plan-b.md'
    4: 'reports/i-t2.md'
    5: 'tools/truchet/nachweise/i-t2-b/65k-p1-frei.png'
    6: 'tools/truchet/nachweise/i-t2-b/65k-p1-lueckenlos.png'
    7: 'tools/truchet/nachweise/i-t2-b/65k-p4-frei.png'
    8: 'tools/truchet/nachweise/i-t2-b/65k-p4-lueckenlos.png'
    9: 'tools/truchet/nachweise/i-t2-b/bedienung.json'
    10: 'tools/truchet/nachweise/i-t2-b/browser.json'
    11: 'tools/truchet/nachweise/i-t2-b/budget.json'
    12: 'tools/truchet/nachweise/i-t2-b/frei-p1-lueckenlos.png'
    13: 'tools/truchet/nachweise/i-t2-b/frei-p4-lueckenlos.png'
    14: 'tools/truchet/nachweise/i-t2-b/haarlinien.json'
    15: 'tools/truchet/nachweise/i-t2-b/i-t1-schutz.txt'
    16: 'tools/truchet/nachweise/i-t2-b/orakel.json'
    17: 'tools/truchet/nachweise/i-t2-b/raute-p1-lueckenlos.png'
    18: 'tools/truchet/nachweise/i-t2-b/raute-p4-lueckenlos.png'
    19: 'tools/truchet/nachweise/i-t2-b/svg-stichprobe.json'
    20: 'tools/truchet/nachweise/i-t2-b/truchet-aus.json'
    21: 'tools/truchet/nachweise/i-t2/aus-pixelvergleich.json'
    22: 'tools/truchet/nachweise/i-t2/haarlinien.json'
    23: 'tools/truchet/nachweise/i-t2/haarlinien.png'
    24: 'tools/truchet/nachweise/i-t2/messung.json'
    25: 'tools/truchet/nachweise/i-t2/p1-2x2.png'
    26: 'tools/truchet/nachweise/i-t2/p1-4x4.png'
    27: 'tools/truchet/nachweise/i-t2/p2-2x2.png'
    28: 'tools/truchet/nachweise/i-t2/p2-4x4.png'
    29: 'tools/truchet/nachweise/i-t2/p4-2x2.png'
    30: 'tools/truchet/nachweise/i-t2/p4-4x4.png'
    31: 'tools/truchet/nachweise/i-t2/p4m-2x2.png'
    32: 'tools/truchet/nachweise/i-t2/p4m-4x4.png'
    33: 'tools/truchet/nachweise/i-t2/pmm-2x2.png'
    34: 'tools/truchet/nachweise/i-t2/pmm-4x4.png'
    35: 'tools/truchet/plan-table.py'
    36: 'tools/truchet/quarter-b-browser.mjs'
    37: 'tools/truchet/quarter-b.test.cjs'
    38: 'tools/truchet/quarter-protection.test.cjs'
    39: 'tools/truchet/seed-browser.mjs'
    40: 'reports/i-t3-plan.md'
    41: 'reports/i-t3-vorrechnung.md'
    42: 'reports/i-t3.md'
    43: 'tools/truchet/fixtures/Abgelehntes_Motiv.json'
    44: 'tools/truchet/i-t3-browser.mjs'
    45: 'tools/truchet/i-t3-detektor.py'
    46: 'tools/truchet/i-t3-stepper.mjs'
    47: 'tools/truchet/i-t3-vorrechnung.cjs'
    48: 'tools/truchet/nachweise/i-t3/65k-cm_d1.png'
    49: 'tools/truchet/nachweise/i-t3/65k-cm_d2.png'
    50: 'tools/truchet/nachweise/i-t3/65k-cm_h.png'
    51: 'tools/truchet/nachweise/i-t3/65k-cm_v.png'
    52: 'tools/truchet/nachweise/i-t3/65k-cmm_d.png'
    53: 'tools/truchet/nachweise/i-t3/65k-cmm_s.png'
    54: 'tools/truchet/nachweise/i-t3/65k-p1.png'
    55: 'tools/truchet/nachweise/i-t3/65k-p2.png'
    56: 'tools/truchet/nachweise/i-t3/65k-p4.png'
    57: 'tools/truchet/nachweise/i-t3/65k-p4g_d.png'
    58: 'tools/truchet/nachweise/i-t3/65k-p4g_s.png'
    59: 'tools/truchet/nachweise/i-t3/65k-p4m.png'
    60: 'tools/truchet/nachweise/i-t3/65k-pg_d1.png'
    61: 'tools/truchet/nachweise/i-t3/65k-pg_d2.png'
    62: 'tools/truchet/nachweise/i-t3/65k-pg_h.png'
    63: 'tools/truchet/nachweise/i-t3/65k-pg_v.png'
    64: 'tools/truchet/nachweise/i-t3/65k-pgg_d.png'
    65: 'tools/truchet/nachweise/i-t3/65k-pgg_s.png'
    66: 'tools/truchet/nachweise/i-t3/65k-pm_d1.png'
    67: 'tools/truchet/nachweise/i-t3/65k-pm_d2.png'
    68: 'tools/truchet/nachweise/i-t3/65k-pm_h.png'
    69: 'tools/truchet/nachweise/i-t3/65k-pm_v.png'
    70: 'tools/truchet/nachweise/i-t3/65k-pmg_d1.png'
    71: 'tools/truchet/nachweise/i-t3/65k-pmg_d2.png'
    72: 'tools/truchet/nachweise/i-t3/65k-pmg_h.png'
    73: 'tools/truchet/nachweise/i-t3/65k-pmg_v.png'
    74: 'tools/truchet/nachweise/i-t3/65k-pmm_d.png'
    75: 'tools/truchet/nachweise/i-t3/65k-pmm_s.png'
    76: 'tools/truchet/nachweise/i-t3/detektortabelle.csv'
    77: 'tools/truchet/nachweise/i-t3/haarlinien.json'
    78: 'tools/truchet/nachweise/i-t3/i-t1-schutz.txt'
    79: 'tools/truchet/nachweise/i-t3/raute-cm_d1.png'
    80: 'tools/truchet/nachweise/i-t3/raute-cm_d2.png'
    81: 'tools/truchet/nachweise/i-t3/raute-cm_h.png'
    82: 'tools/truchet/nachweise/i-t3/raute-cm_v.png'
    83: 'tools/truchet/nachweise/i-t3/raute-cmm_d.png'
    84: 'tools/truchet/nachweise/i-t3/raute-cmm_s.png'
    85: 'tools/truchet/nachweise/i-t3/raute-p1.png'
    86: 'tools/truchet/nachweise/i-t3/raute-p2.png'
    87: 'tools/truchet/nachweise/i-t3/raute-p4.png'
    88: 'tools/truchet/nachweise/i-t3/raute-p4g_d.png'
    89: 'tools/truchet/nachweise/i-t3/raute-p4g_s.png'
    90: 'tools/truchet/nachweise/i-t3/raute-p4m.png'
    91: 'tools/truchet/nachweise/i-t3/raute-pg_d1.png'
    92: 'tools/truchet/nachweise/i-t3/raute-pg_d2.png'
    93: 'tools/truchet/nachweise/i-t3/raute-pg_h.png'
    94: 'tools/truchet/nachweise/i-t3/raute-pg_v.png'
    95: 'tools/truchet/nachweise/i-t3/raute-pgg_d.png'
    96: 'tools/truchet/nachweise/i-t3/raute-pgg_s.png'
    97: 'tools/truchet/nachweise/i-t3/raute-pm_d1.png'
    98: 'tools/truchet/nachweise/i-t3/raute-pm_d2.png'
    99: 'tools/truchet/nachweise/i-t3/raute-pm_h.png'
    100: 'tools/truchet/nachweise/i-t3/raute-pm_v.png'
    101: 'tools/truchet/nachweise/i-t3/raute-pmg_d1.png'
    102: 'tools/truchet/nachweise/i-t3/raute-pmg_d2.png'
    103: 'tools/truchet/nachweise/i-t3/raute-pmg_h.png'
    104: 'tools/truchet/nachweise/i-t3/raute-pmg_v.png'
    105: 'tools/truchet/nachweise/i-t3/raute-pmm_d.png'
    106: 'tools/truchet/nachweise/i-t3/raute-pmm_s.png'
    107: 'tools/truchet/nachweise/i-t3/truchet-aus.json'
  operator: 'deepStrictEqual'
  stack: |-
    TestContext.<anonymous> (/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree/tools/truchet/protection.test.cjs:21:12)
    Test.runInAsyncScope (node:async_hooks:214:14)
    Test.run (node:internal/test_runner/test:1047:25)
    Test.start (node:internal/test_runner/test:944:17)
    startSubtestAfterBootstrap (node:internal/test_runner/harness:296:17)
  ...
# Subtest: Renderer, Goldens und sketch.js sind byteidentisch zur Prüfbasis
not ok 2 - Renderer, Goldens und sketch.js sind byteidentisch zur Prüfbasis
  ---
  duration_ms: 8.527667
  type: 'test'
  location: '/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree/tools/truchet/protection.test.cjs:24:1'
  failureType: 'testCodeFailure'
  error: 'core/tiling.js'
  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  expected: true
  actual: false
  operator: '=='
  stack: |-
    TestContext.<anonymous> (/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree/tools/truchet/protection.test.cjs:27:16)
    Test.runInAsyncScope (node:async_hooks:214:14)
    Test.run (node:internal/test_runner/test:1047:25)
    Test.processPendingSubtests (node:internal/test_runner/test:744:18)
    Test.postRun (node:internal/test_runner/test:1173:19)
    Test.run (node:internal/test_runner/test:1101:12)
    async startSubtestAfterBootstrap (node:internal/test_runner/harness:296:3)
  ...
1..2
# tests 2
# suites 0
# pass 0
# fail 2
# cancelled 0
# skipped 0
# todo 0
# duration_ms 87.515708
```

</details>
