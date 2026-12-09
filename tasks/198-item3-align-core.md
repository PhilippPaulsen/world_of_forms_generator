# Auftrag 198 — Item 3, Schritt 1: `alignLayerToBaseShape()` (Core + Test, ohne UI)

**Typ K (Kern), Prüfstufe L2 + Tests aus Plan 4.2.** Regeln: docs/agent-rules.md. Plan: `_Plaene/Item3-Plan.md` (freigegeben 2026-12-09). Branch: task/198-item3-align-core von main (erwarteter HEAD 60e764bd). Kein Merge, kein Push.

**Ziel / Aufgabe:**
1. Neue reine Funktion `alignLayerToBaseShape(base, layerShape, layerSpec, view)` in `core/forms.js` nach `alignLayerToBase()` (Plan 2.1): Größe nach Tabelle 1.1 mit festgenageltem Ausdruck (`2 * fB / Math.sqrt(3)`, `fB * Math.sqrt(3) / 2`), Versatz P − Q aus `layerGrid`, Rest |v| < 1e-9 auf 0, Drehung 0; Sperren `same-shape`, `square-hex`, `alt-net`, `size`, `lage`, `range`, `invalid`.
2. Neuer Test `tools/layers/test-align-shape.js` (Plan 4.1): Pins, Formeln f_B 1..9, Knotenkoinzidenz, Idempotenz (auch nach C10), Rundlauf über die Sitzung, Sperren, Reinheit, Sabotage.

**Schreiben nur:** `core/forms.js` (nur die neue Funktion), `tools/layers/test-align-shape.js`, diese Datei, `reports/198.md`.

**Nicht ändern:** `sketch.js`, UI-Dateien, `ui-i18n.js`, `index.html` (kein Cache-Wechsel, der kommt in Schritt 4), `output-pins.json`, übrige `core/`-Funktionen.

**Abbruch:** fällt ein Rundlauf oder eine Koinzidenz durch: stoppen und berichten.
