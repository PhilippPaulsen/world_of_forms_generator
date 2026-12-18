# 327 – Schalter „Gleiche Helligkeit“ (S1–S3): Bericht

Basis `origin/main` = `b90b1cbb` (vor dem Start und am Ende per `git fetch` geprüft; 323d nicht gemerged, kein Rebase nötig). Branch `feat/327` (3 Commits, einer je Stufe), Merge-Zweig `merge/327` frisch von `origin/main`. Nichts gepusht, nichts aufgeräumt.

## Was gebaut ist
- **S1** `color-harmony/ui/LightnessMatch.mjs`: reine Funktion `matchLightness(selection, ref)`; L := Oklab-L der angezeigten Ankerfarbe, Farbton bleibt, Buntheit bleibt, außer sie passt bei diesem L nicht in sRGB (dann radial gekappt, kein 0,92-Vorbehalt); Anker byte-identisch; nur 2/3/4/V. Report mit `kept`/`pale` (blass: < 30 % Buntheit übrig, vorher ≥ 0,04). Test `tools/color/test-lightness-match.js`: eigene, unabhängige Oklab-Rechnung über 2688 Auswahlen (4 Typen × 24 × 28), 7 Sabotagen, 23/23. `CALIBRATION.md`, `docs/terminology.md`.
- **S2** Schalter `#btn-lightness-match` (Farbe-Zeile, nach der Dreieck-Gruppe, `.icon-btn`, `aria-pressed`, Tooltip = aria-label, Deutsch im Code, Englisch nur in `ui-i18n.js`; das Wort „Wert“ kommt im Namen nicht vor). Ein globaler Schalter, wirkt sofort auf die aktive Ebene, nur im Speicher (aus beim Laden; kein `core/session*.js`, kein Storage-Key, S5 entfällt). Gesperrt (`aria-disabled`, Grund als Tooltip) bei B, W, S, übergebener Auswahl, neutralem Anker, Füllung aus, Modul lädt noch. Ein einziger Bauort `buildSelection`; der Spur-Stepper baut neu, was gemalt wurde (`matchedFor`). Test `tools/color/test-lightness-switch.js` (schneidet die echte Sperr-Funktion aus dem Quelltext und lässt sie laufen; Sabotagen), 31/31.
- **S3** Hinweis (Toast, keine Sperre) wenn Mitglieder unter 30 % Buntheit behalten: Anzahl und stärkster Verlust; derselbe Text nicht öfter als alle 6 s.

## Prüfungen (Stand am Ende)
`proof.sh L1 327` PASS (nach jeder Stufe); `test-output-pins.js` 13/13 und `-autofill.js` 7/7 ohne `--update`; `guard.sh b90b1cbb` PASS; Wächter `schnell` PASS (63/63, 15/15); `test-farborgel-handoff` 173/173; `test-esm-cachebust` 23/23; `test-i18n`, `test-cache-name` (`COUNTS.index` 60 → 61: ein Modul-Script mehr, Hinweis im Kommentar), `test-phone-*` PASS. Chrome (Pane): Byte-Werte des Schalters = Node-Rechnung (Gelb `pa`, Gegenfarbe vorher `[22,82,241]`, danach `[226,236,255]`, 11 % Buntheit bleiben).
**L2: nicht gelaufen** – erst nach dem Push von 323d (Zeitmessungs-Tests nicht parallel); bitte sagen, wann.

## Befund Phone (bitte entscheiden – nichts umgebaut)
Der Schalter steht **nicht** in `ui-phone-config.js` und ist auf dem Phone nicht sichtbar (375 und 320 px: Screenshots unten). Grund, gemessen mit `validate()`:
- Harmonie-Zeile 1 (Kreis/Dreieck + Kardinalität): 337 px → **393 px** mit Schalter; verfügbar 343 px bei 375 px (+50 px zu viel). Bei 320 px (Scroll-Zeile, aber `validate` verlangt trotzdem, dass sie in 343 passt) gleich.
- Zeile 2 (Farbton-Stepper 117 + Register-Stepper 117 + Vorschau 48 = 298 px; schmal 282): → **354 px** (+11 px über 343; schmal 338, +50 über 288).
Die Zeile mit dem Schalter würde den Rahmen sprengen; ein Eintrag wurde von `test-phone-config`/`-engine` abgelehnt und zurückgenommen. Alternativen des Plans (nicht gebaut): (a) Schalter ins Phone-„Mehr“-Sheet; (b) dritte Zeile im Panel (heute 2 × 48 px); (c) `validate` für Scroll-Zeilen lockern (Schalter hinter dem Scrollen); (d) etwas anderes verkleinern. Empfehlung: (a). Nebenbefund: der Toast wird auf 375 px mit „…“ gekürzt (`am stärksten:…`); auf dem Phone ist der Schalter nicht erreichbar, tritt also nur nach Desktop → Phone-Wechsel mit eingeschaltetem Schalter auf.

## Baselines (`docs/baselines.md`, Absatz „Task 327“)
Neu: `tools/ui/baseline-farbe-327.json` (advanced) und `-simple.json`, nur Farbe-Tab, neun Zellen (fein 768/1100/1440/375/936, grob 768c/1100c/1440c/1032c). Vergleich gegen dieselben Zellen auf `origin/main` (`wt-327-base`, gleiche Sitzung): ausschließlich `#farbe-anchor-hue-stepper`, `#farbe-anchor-register-stepper`, `#farbe-anchor-preview` rücken nach rechts (fein +44 px = 36 + 8; grob +56 px = 48 + 8): 204 + 204 (advanced), 120 + 120 (simple) Rect-Unterschiede, sonst 0. 375 fein: 0. Phone (`recordPhone`, Farbe, 320 und 375): **0 Unterschiede** → keine neue Phone-Datei. Form und Netz sowie die `-farbton`-Dateien nicht neu aufgenommen (Schalter nur im Farbe-Tab). Gegen `baseline-netzart-14` (`bc1377e3`) gibt es weitere Unterschiede (z. B. `#layer-rail` bei 768) – aus dem Baum zwischen `bc1377e3` und `b90b1cbb`, nicht aus dieser Aufgabe.

## Bilder (`Berichte-Truchet/327-bilder/`, nur Screenshots der App, keine Buchbilder)
`1440-aus-vierer-gelb-pa`, `1440-an-gegenfarben-gelb-pa`, `1440-an-toast-gelb-pa`, `1440-aus-gegenfarben-gelb-pa`, `1440-B-gesperrt`, `768-an-dreier-toast`, `375-phone-kein-schalter`, `320-phone-kein-schalter`. (Die Aufnahme „1440 an“ ohne Toast stammt aus einer Sitzung mit gecachtem altem `ui-farbe.js`; die Toast-Aufnahme danach.)

## Außerhalb des Repos geändert
`/Users/flipmac/Documents/flip/The World of Forms/.claude/launch.json`: zwei Einträge ergänzt, `wt327` (Port 8437) und `wt327base` (Port 8438). Worktree `wt-327-base` (detached `b90b1cbb`) und die Server stehen noch; ein Aufnahme-Empfänger (node, Port 8991, Scratchpad) läuft im Hintergrund.

## Alte Sitzungen
Nichts im Format geändert (K-1): keine neuen Felder, kein Schlüssel; der Schalter steht nie in Sitzung, Export oder URL. Geladene Sitzungen: Schalter aus.

## Dateien für den Cache-Bump bei Sync 307b (nicht gebumpt, CN-1)
Aus 327: `index.html` (neues Modul-Script `LightnessMatch.mjs?v=`, Schalter), `ui-farbe.js`, `ui-i18n.js`, `color-harmony/ui/LightnessMatch.mjs` (neu), `tools/ui/cache-name.js` (COUNTS.index 61). Aus 326 weiterhin: `FullColorCalibration.mjs`, `i18n.mjs`, `views/TriangleView.mjs`, `views/CalibrationView.mjs`, `styles.css`.
