# I-T2 · Quadrat-Prototyp für Philipps Sichttest

**Branch** `feature/truchet-quarter`, aufgebaut auf `114a100ab381a2c252b22b0704245a7d54d53b56`. Die echte App setzt den oberen linken Quadranten mit Linien und bemalten Flächen als Kachel ein. Die ursprüngliche Basis bleibt sichtbar. Bei 2 × 2 ist die Masche eine Ausgangsmasche groß, bei 4 × 4 ist ihre Kantenlänge doppelt so groß. Für die Screenshots sind das 150 und 300 Canvas-Pixel bei einer unveränderten Kachelkante von 75 Pixeln.

## Lokal ansehen

[App mit der Mittelpunktsraute öffnen](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=square&ordnung=2&lage=1&group=4%2A&lines=22d&size=4x4). In der erweiterten Ansicht neben Morph auf das Truchet-Symbol klicken. Für das Orakelbeispiel **p4**, **2 × 2** und **Seed 5** einstellen, die Eingabe mit Enter bestätigen. Die Auswahl „Masche“ wechselt auf 4 × 4. Der Link lädt das bestehende Katalogmotiv `2q1/4* 22d`. Für dieselbe absolute Größe wie in der Messung im oberen Größenfeld den Wert 4 wählen. Die Vergleichsform [Diagonalkachel](http://127.0.0.1:18775/index.html?mode=advanced&lang=de&v=2&shape=square&ordnung=2&lage=1&group=4%2A&lines=33k&size=4x4) verwendet `2q1/4* 33k`.

Falls der lokale Server beendet wurde, im Terminal starten:

```sh
cd "/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree"
python3 -m http.server 18775 --bind 127.0.0.1
```

## Screenshots der Raute

Chrome 158.0.8127.37, 1200 × 900 CSS-Pixel, DPR 1, Seed 5. Die Linien der Basis sind sichtbar. Die Flächenfüllung der Basis war für diese Gruppenmessung ausgeschaltet, sodass die ausgefüllte Hälfte jeder Truchet-Kachel erkennbar bleibt.

| Gruppe | 2 × 2 | 4 × 4 |
|---|---|---|
| p1 | ![Raute p1, 2 × 2](../tools/truchet/nachweise/i-t2/p1-2x2.png) | ![Raute p1, 4 × 4](../tools/truchet/nachweise/i-t2/p1-4x4.png) |
| p2 | ![Raute p2, 2 × 2](../tools/truchet/nachweise/i-t2/p2-2x2.png) | ![Raute p2, 4 × 4](../tools/truchet/nachweise/i-t2/p2-4x4.png) |
| pmm | ![Raute pmm, 2 × 2](../tools/truchet/nachweise/i-t2/pmm-2x2.png) | ![Raute pmm, 4 × 4](../tools/truchet/nachweise/i-t2/pmm-4x4.png) |
| p4 | ![Raute p4, 2 × 2](../tools/truchet/nachweise/i-t2/p4-2x2.png) | ![Raute p4, 4 × 4](../tools/truchet/nachweise/i-t2/p4-4x4.png) |
| p4m | ![Raute p4m, 2 × 2](../tools/truchet/nachweise/i-t2/p4m-2x2.png) | ![Raute p4m, 4 × 4](../tools/truchet/nachweise/i-t2/p4m-4x4.png) |

## Orakel und Gruppen

Das gelesene `Truchet_Music/sketch.js` gibt für p4 mit Anfangstyp 3 die Reihen oben **3, 0**, unten **1, 2** vor. Im Browser wurden die Typen unabhängig aus dem rechten Winkel jedes tatsächlich platzierten Halbquadrats bestimmt. Die aktive Ebene hatte genau diese vier Typen. Beide Prüfpunkte liegen außerhalb der gefüllten Basisraute. Die Pixelprobe erfolgte am Canvas und an einem im Browser gerasterten regulären SVG-Export. Die Basisfüllung war für diese Probe eingeschaltet. Für den zweiten Durchgang wurde Auto-Fill auf Basis und Ergebnisebene aktiviert.

| Auto-Fill | links, Canvas und SVG (281, 236) | rechts, Canvas und SVG (318, 236) |
|---|---|---|
| aus | #696969, vorher #ffffff | #ffffff, identisch zum ausgeschalteten Bild |
| an | #696969, vorher #ffffff | #ffffff, identisch zum ausgeschalteten Bild |

Die 20 Kurzprüfungen umfassen fünf Gruppen, zwei Quellmotive und zwei Seeds bei 2 × 2. Die fünfte Ergebnisspalte belegt zusätzlich die fünf Screenshots bei 4 × 4. Der unabhängige P-T-Detektor erhielt den tatsächlichen gekachelten SVG-Ausgang einschließlich der Basislinien. Deckungsgleiche Strecken wurden auf einheitliche Teilstücke gebracht. Die Diagonalkachel ist die einzelne offene Diagonale im oberen linken Viertel der Kreuzdiagonalen der Basis. Bei der Raute unterschieden konzentrisch verkleinerte Konturen der exportierten einfarbigen Halbquadrate im Detektoreingang zusätzlich die bemalte Hälfte. Diese Markierungen gehören nur zur Messung. Für beide Auswertungen wurde die Anwesenheit jedes gewählten Gruppenerzeugers einschließlich seiner Translation geprüft.

| Gewählt | Raute, Seed 5 | Raute, Seed 17 | Diagonale, Seed 5 | Diagonale, Seed 17 | Raute 4 × 4, Seed 5 |
|---|---|---|---|---|---|
| p1 | cm | p1 | cmm | cmm | p1 |
| p2 | p4m | p4m | pmm | pmm | p2 |
| pmm | p4m | p4m | p4m | p4m | pmm |
| p4 | p4g | p4g | p4m | p4m | p4 |
| p4m | p4m | p4m | p4m | p4m | p4m |

Die Tabelle gibt die erkannte Gruppe des Musters mit Füllinformation an. Beispiel: Bei der Raute p4 und Seed 5 haben die reinen Linien bei 2 × 2 die Gruppe p4m, das bemalte Muster p4g. Bei 4 × 4 erkennt der Detektor am bemalten Muster genau p4. [Vollständige Messergebnisse einschließlich Liniengruppen, Flächenzahlen und RGBA-Proben](../tools/truchet/nachweise/i-t2/messung.json)

## Füllanschluss und Prüfgrenzen

`core/truchet.js` schneidet die quadratische Kachel vor dem Netzwarp aus. Es ermittelt die lokalen Zustände aus Linien und farbigen Flächenrändern, prüft den Stabilisator jedes festen Platzes und verteilt die ausgewählten Zustände über die Ortsbahn. Der Anschlussfilter vergleicht Schnittpositionen im Inneren gemeinsamer Seiten. Ecktreffer gehören zum gemeinsamen Gitterknoten. Für Linienendpunkte sucht der Compiler eine passende reguläre Quadratordnung bis 12. Ein leerer Ausschnitt, Kurven oder ein nicht darstellbares Motiv ergeben eine Meldung in der Leiste. Die Bemalung verwendet die eingeschlossenen Motivflächen der Quelle samt Farbe. Das automatisch hinzugefügte Hintergrundfeld der Basis bleibt auf der Basis.

In `computeLayerCellFaces()` erhält ausschließlich das vom aktiven Truchet-Zustand verwaltete Quadrat seine kompilierten Flächen. Deren Schnittkanten erzeugen keine sichtbaren Linien. Canvas und SVG nutzen denselben Kacheldurchgang. Dreieck und Hex nutzen weiterhin Modus A. Eine alte Session behält ihren gespeicherten Modus. Ein Session-Rundlauf von 4 × 4, p4, Seed 5 stellte die 16 platzierten Polygone samt Farbe wieder her.

- **Truchet aus:** 30/30 PNGs bei DPR 1 und 30/30 bei DPR 2 sind im direkten Bytevergleich mit frisch aufgenommenen Bildern von `114a100a` identisch. Dieselben 60 PNGs stimmen auch mit den früheren I-T1-Aufnahmen überein. Die bestehenden Goldens blieben unverändert. [SHA-256 je Szene und Pixeldichte](../tools/truchet/nachweise/i-t2/aus-pixelvergleich.json)
- **SVG aus:** Der Export der Raute ist auf beiden Ständen byteidentisch, 48552 Bytes. SHA-256: `f7721162d4b197e82bb05c66a33db6c66808d4098026e59a9751f1983ae901fc`.
- **Haarlinien:** Bei ausgeschalteten Linien und RGB (32, 96, 144) wichen **0 von 127** geprüften Zeilen an der Zellkante x=225 ab. Größte Kanaldifferenz 0. Das ist die gleiche pixelachsengerechte Probe wie in I-T1. [Messprotokoll](../tools/truchet/nachweise/i-t2/haarlinien.json) · [Screenshot](../tools/truchet/nachweise/i-t2/haarlinien.png)
- **Schutztest gegen 114a100a:** `node --test tools/truchet/quarter-protection.test.cjs` besteht mit **2/2**. Der Test prüft Datei, Funktionsname, beide Diff-Positionen und den exakten Inhalt des Renderer-Diffs. Der zweite Teil kontrolliert die übrigen Core-Dateien, sketch.js, Galerie, Guard und die bestehenden Tests und Goldens gegen die Basis. Die sieben bestehenden Truchet-Compiler-, Rotations- und Sessionprüfungen bestehen ebenfalls.

## Guard und historischer Schutztest

Beide Guard-Läufe enden wie freigegeben mit Status 1. Gegen die I-T2-Basis erscheinen genau der Compiler und der Füllanschluss. Die beiden Session-Dateien im Vergleich gegen die ältere Basis stammen aus I-T1.

`bash tools/guard.sh 114a100a`

```text
guard: changes against 114a100a: FAIL
  changed:   core/tiling.js
  changed:   core/truchet.js
```

`bash tools/guard.sh b3651870`

```text
guard: changes against b3651870: FAIL
  changed:   core/session-apply.js
  changed:   core/session.js
  changed:   core/tiling.js
  changed:   core/truchet.js
```

Der unveränderte I-T1-Schutztest meldet zwei erwartete Abweichungen. Seine feste Pfadliste enthält den neuen Renderer-Anschluss, den Bericht und die neuen Prüfnachweise nicht. Sein Bytevergleich meldet genau `core/tiling.js`. Der zusätzliche I-T2-Test prüft den Inhalt dieses Anschlusses gegen `114a100a`.

<details>
<summary>Vollständige Ausgabe von <code>node --test tools/truchet/protection.test.cjs</code></summary>

<pre>TAP version 13
# Subtest: Geänderte Pfade gegen die freigegebene Prüfbasis
not ok 1 - Geänderte Pfade gegen die freigegebene Prüfbasis
  ---
  duration_ms: 23.538167
  type: 'test'
  location: '/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree/tools/truchet/protection.test.cjs:18:1'
  failureType: 'testCodeFailure'
  error: |-
    Expected values to be strictly deep-equal:
    + actual - expected
&#32;&#32;&#32;&#32;
    + [
    +   'core/tiling.js',
    +   'reports/i-t2.md',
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
    +   'tools/truchet/quarter-protection.test.cjs'
    + ]
    - []
&#32;&#32;&#32;&#32;
  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  expected:
  actual:
    0: 'core/tiling.js'
    1: 'reports/i-t2.md'
    2: 'tools/truchet/nachweise/i-t2/aus-pixelvergleich.json'
    3: 'tools/truchet/nachweise/i-t2/haarlinien.json'
    4: 'tools/truchet/nachweise/i-t2/haarlinien.png'
    5: 'tools/truchet/nachweise/i-t2/messung.json'
    6: 'tools/truchet/nachweise/i-t2/p1-2x2.png'
    7: 'tools/truchet/nachweise/i-t2/p1-4x4.png'
    8: 'tools/truchet/nachweise/i-t2/p2-2x2.png'
    9: 'tools/truchet/nachweise/i-t2/p2-4x4.png'
    10: 'tools/truchet/nachweise/i-t2/p4-2x2.png'
    11: 'tools/truchet/nachweise/i-t2/p4-4x4.png'
    12: 'tools/truchet/nachweise/i-t2/p4m-2x2.png'
    13: 'tools/truchet/nachweise/i-t2/p4m-4x4.png'
    14: 'tools/truchet/nachweise/i-t2/pmm-2x2.png'
    15: 'tools/truchet/nachweise/i-t2/pmm-4x4.png'
    16: 'tools/truchet/quarter-protection.test.cjs'
  operator: 'deepStrictEqual'
  stack: |-
    TestContext.&lt;anonymous&gt; (/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree/tools/truchet/protection.test.cjs:21:12)
    Test.runInAsyncScope (node:async_hooks:214:14)
    Test.run (node:internal/test_runner/test:1047:25)
    Test.start (node:internal/test_runner/test:944:17)
    startSubtestAfterBootstrap (node:internal/test_runner/harness:296:17)
  ...
# Subtest: Renderer, Goldens und sketch.js sind byteidentisch zur Prüfbasis
not ok 2 - Renderer, Goldens und sketch.js sind byteidentisch zur Prüfbasis
  ---
  duration_ms: 8.554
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
    TestContext.&lt;anonymous&gt; (/Users/flipmac/.codex/.chatgpt-projects/g-p-692fe1f47d94819197ccc474d619a3ae/truchet-quarter-worktree/tools/truchet/protection.test.cjs:27:16)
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
# duration_ms 88.693875
</pre>

</details>

## Schritt A · Seed-Pfeile, 30. November 2026

Ausgangspunkt `53774028`. Beim nativen Pfeilklick von 4 auf 5 zeigte das Zahlenfeld bereits 5 an, während Truchet weiter Seed 4 verwendete und dessen Canvas-PNG zeichnete. Der Handler in `ui-truchet.js` übernimmt jetzt bestätigte Wertänderungen des Zahlenfelds und die Enter-Eingabe auf demselben Weg.

Der [Browser-Test](../tools/truchet/seed-browser.mjs) bedient die nativen Pfeile mit Maus- und Tastaturereignissen. Chrome 158.0.8127.37, 1200 × 900, DPR 1, Raute, p1, 4 × 4. Direkt nach dem Schritt und bei weiterhin fokussiertem Feld stimmten angezeigter und angewandter Seed sowie das Canvas-PNG in allen Fällen überein.

| Ziel | Geprüfte Eingaben | SHA-256 des Canvas-PNG |
|---|---|---|
| 5 | Mauspfeil hoch, Pfeiltaste hoch, direkte Eingabe und Enter | `5fa14670e6cfb6db9cae53acda255f5dd1a6af16592c997e9f61b213fdee4497` |
| 4 | Mauspfeil runter, Pfeiltaste runter, direkte Eingabe und Enter | `1a425a8d568e0d95c757ee1f3c062ac2c85ba1215194e78f7170fcfde9a160f4` |

Wiederholbar bei laufender App auf Port 18775 mit `node tools/truchet/seed-browser.mjs <DevTools-Port eines lokalen Test-Chrome>`. Der Test öffnet und schließt einen eigenen Tab im Testprofil.

**Vergleich mit 114a100a.** Beide Stände wurden im selben laufenden Headless-Chrome neu aufgenommen. Bei ausgeschaltetem Truchet waren bei DPR 1 und DPR 2 jeweils 30/30 PNG-Dateien byteidentisch. Im Vergleich mit den älteren archivierten Aufnahmen wichen die heutigen PNG-Dateien auf beiden Ständen gleichermaßen ab. Die direkte SVG-Ausgabe beider Stände war byteidentisch (48 552 Bytes, SHA-256 `f7721162d4b197e82bb05c66a33db6c66808d4098026e59a9751f1983ae901fc`). Die Haarlinienprobe ergab 0/127 abweichende Zeilen, maximale Kanaldifferenz 0.

Der zusätzliche Schutztest gegen 114a100a bestand 2/2, die bestehenden Truchet-Compiler-, Rotations- und Sessionprüfungen 7/7. Der unveränderte I-T1-Test meldet weiterhin seine historische Pfadliste (einschließlich neuem Browser-Test und Plan) und den Bytevergleich von `core/tiling.js`. Die beiden Guard-Aufrufe ergaben wörtlich:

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

[Plan zur Freigabe für Schritt B](i-t2-plan-b.md)
