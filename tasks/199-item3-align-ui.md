# Auftrag 199 — Item 3, Schritt 2: UI für das Ausrichten von Ebenen anderer Grundform

**Typ K (UI), Prüfstufe L2 + Tests aus Plan 4.2, kurzer Browser-Sichttest Desktop.** Regeln: docs/agent-rules.md. Plan: `_Plaene/Item3-Plan.md` 2.2 bis 2.4 und 4.3 (freigegeben 2026-12-09). Branch: task/199-item3-align-ui von main (erwarteter HEAD c0100b80, Merge von 198). Kein Merge, kein Push.

**Ziel / Aufgabe:**
1. `sketch.js`: `layerSizeDisplay(f)` (höchstens 2 Stellen), `alignAvailability(layer)` mit Sperrgründen (square-hex, alt-net, size, lage, Truchet) über `UI.setDisabled`, Handler-Weiche (gleiche Form wie bisher, andere Form über `alignLayerToBaseShape`), Wache `isTruchet`, Rückfrage über `timelineConfirm` bei Linien, Erfolg: Größe, Versatz, Drehung 0, Felder, `syncAutoFillControls()`, kurze Meldung.
2. Versatz-Anzeige auf 2 Stellen (nur Anzeige).
3. `ui-layer.js` `sizeCompute`: oben floor + 1, unten ceil − 1, über 9 nach oben gesperrt, nach unten 9.
4. `ui-i18n.js`: neun Schlüssel (DE/EN); `say('align', …)` über `UI.t('layer.align.notAchievable')`.
5. Tests nach 4.3 nachziehen; `test-confirm-dialog.js` nicht ändern.

**Nicht ändern:** `index.html` (kein Markup, kein Cache-Wechsel), `core/`, `output-pins.json`, `ui.js`.

**Entscheidung Pin-Konflikte (2026-12-09, Variante „Offsets as before“):** Der Versatz bleibt in `sketch.js` ungerundet, die Desktop-Anzeige mit 2 Stellen entfällt, `test-phone-config.js` bleibt unverändert. `test-resize-layers.js` (7) wird auf `layerSizeDisplay` nachgezogen. `test-layer-more.js:111` behält den ursprünglichen Wortlaut. Die fünf Fixed-Ref-Pins auf `sketch.js` laufen über `tools/dev/before-task199.js` (exakte Rückführung, wirft laut bei Abweichung).
