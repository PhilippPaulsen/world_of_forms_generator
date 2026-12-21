# Plan: Default-Ordnung 4 und Farb-Default (nur gelesen, kein Code, kein Commit)

Stand: Baum `99e6e057` (Merge feat/327), Worktree `wt-307b`. Frist 30.12., Checkpoint 2.01., Freeze 5.01.
Gemessen wurde nur in einer Scratch-Kopie (siehe 2); im Repo ist nichts geändert.

## Kurzfassung

- **Ordnung 4** ist eine Ein-Zeilen-Änderung: `index.html:499` (`value="2"` → `"4"`). Kein `core/`, kein `sketch.js`, kein `vendor/`. Ein Test wird rot (ein Pin), alle anderen Treffer sind unberührt.
- **`ca`** kommt aus `newFaceAnchor()` in `core/facecolor.js:1006`. Es ist der erste Eintrag der Registerliste und wurde nie bewusst gewählt. Er ist hell, weil `ca` 56 % Weiß enthält. Variante A ändert `core/facecolor.js` (braucht Freigabe), Variante B bleibt in `ui-farbe.js`.
- Offene Entscheidung für Philipp: der Cache-Bump (siehe 4).

## 1. Wo wird der Default gesetzt?

Es gibt **eine** wirksame Stelle, und sie gilt für alle Grundformen gleich.

| Stelle | Wirkung |
|---|---|
| `index.html:499` `<input id="node-count-input" … value="2">` | **Die Quelle.** `sketch.js:254` liest den Wert in `setup()` (`projectGridSpec(gridSpecForOrdnung(currentShape, parseInt(nodeInput.value()) \|\| 2, 1))`). |
| `sketch.js:254` Rückfall `\|\| 2` | greift nur bei leerem oder ungültigem Feld. |
| `core/state.js:39-40` `gridSpec = {ordnung: 2}`, `nodeCount = 3` | nur Anfangswert vor `setup()`. Wird durch den Wert aus dem Feld überschrieben. Wirkt sonst nur in den Node-Tests (Fake-Umgebung ohne Feld). |
| `index.html:1241` `#layer-node-count-input value="2"` | Ebenenfeld. Eine neue Ebene startet als Kopie der Basis; `sketch.js:1192` schreibt beim Ebenenwechsel den Wert der Ebene ins Feld. Der Anfangswert ist unwirksam. |

- **Neubesucher:** `restoreSessionAtStartup()` findet keinen Snapshot im `sessionStorage`. Der gilt je Tab, also auch ein neuer Tab eines alten Besuchers. Dann gilt Stelle 1. Startform ist das Dreieck (`core/state.js:76`), Startmodus ist `simple` (`UI_MODE_NEW_VISITOR`, `core/state.js:64`).
- **„Neu anfangen":** `sessionRestart` (`sketch.js:2319`) löscht den Snapshot und lädt `location.pathname` ohne Parameter. Das ergibt dieselbe Stelle 1. Der Neustart baut den Zustand nicht von Hand zurück.
- **Reset:** Es gibt keinen eigenen Reset für das Gitter. „Reset Color" betrifft nur Farben. Ein Formwechsel behält die Ordnung (Task 068c3a, begrenzt auf das Maximum der neuen Form). `Clear` löscht Linien, nicht das Gitter.
- **Je Form?** Ein einheitlicher Default reicht, weil die Ordnung beim Formwechsel bleibt. Ein formabhängiger Default würde nur den Start ändern und beim ersten Klick auf eine andere Form verschwinden. Ordnung 4 ergibt 15 Knoten (Dreieck), 25 (Quadrat), 61 (Sechseck).
  - Die Sin/Tan-Untergrenze ist Ordnung 3 (Dreieck, Quadrat) und 4 (Sechseck) (`gridMinOrdnungTrig`, `core/forms.js:665`). Ordnung 4 erfüllt sie für alle drei Formen.

## 2. Was ändert sich bei Ordnung 4?

**Gemessen** (Scratch-Klon von `99e6e057`, nur `index.html:499` geändert, `/private/tmp/…/scratchpad/clone2`):
alle 88 `tools/ui/test-*.js`, `tools/grid/test-ordnung-stepper.js`, `tools/color/test-anchor*.js`, `tools/presets/test-output-pins.js` und `test-presets.js`.
Ergebnis: **genau ein Test wird rot**, `tools/grid/test-ordnung-stepper.js`, Prüfung (5) (Zeile 151). Sie prüft `value="2"` per Regex und muss auf `"4"` umgestellt werden. Die Prüfung steht im Text als „the default value is 2 (the old 3 = ordnung 2)". Alle anderen laufen grün.
Nicht gemessen: der volle L2-Lauf (24 Minuten), alle Chrome-Läufe, Baselines.

| Bereich | Erwartung | Sicherheit |
|---|---|---|
| Tests (L2) | ein Pin zieht um (siehe oben). Die übrigen Suiten lesen `core/state.js` (unverändert) oder setzen ihr Gitter selbst (`ordnung: 2` steht in über 30 Tests explizit im Code). | gemessen für die Teilmenge, für den Rest geschlossen |
| `output-pins.json` (13/13, nie `--update`) | **unberührt.** Die zehn Presets tragen `settings.grid` selbst (alle Quadrat, Ordnung 4, `uiMode simple`) und ihren Farbanker (`ia`). Der Default wird nie gelesen. `test-output-pins.js` lief grün. | gemessen |
| Baselines (`baseline-farbe-327l*.json`, `baseline-netzart-14*.json`, `baseline-phone-8*.json`) | Sie speichern Rechtecke, keine Zahlentexte. Die Ziffer 2 → 4 ändert die Boxbreite nicht (`min-width: 2.5ch`). **Offen:** im Tab Netz („start"-Schnappschuss, frische Seite) könnten Netzsteuerungen bei Ordnung 4 sichtbar oder aktiv statt versteckt sein. Das lässt sich nur mit Chrome messen. | **nicht gemessen** |
| Preset-Links ohne Parameter | Die Presets sind Sitzungsdateien mit eigenem Gitter. Ein Link `index.html` ohne Parameter landet bei Stelle 1 (neu: Ordnung 4). Links mit `?v=2&shape=&ordnung=…` und `?form=…` tragen ihr Gitter selbst. Die Website verlinkt auf `/studio/`; die Studio-Kopie ändert sich nur durch den Sync 307b. | gelesen |
| Session-Start | Neue Sitzungen speichern `settings.grid.ordnung = 4`. Das ist ein Wert, kein neues Feld, K-1 bleibt gewahrt. Alte Sitzungen und Exporte sind unverändert (ihr Gitter steht in der Datei). | gelesen |
| Formorgel „Open in Studio" | Der Link trägt immer Parameter (`index.html?form=<datei>`, `gallery-register.js:1980`). Unberührt. | gelesen |
| Wächter (Truchet) | `waechter.mjs` öffnet `index.html` ohne Parameter, setzt aber jede Fixture mit `H.set` (eigenes Gitter, eigene Linien). Erwartung: 0 Abweichungen. Die Referenz darf nie automatisch geändert werden. | **nicht gemessen** |
| Laufzeit | Der Zufallsstart (`addRandomConnection`) zeichnet mehr Fläche (Dreieck 15 statt 6 Knoten). Erster Draw und Ruckeln (vgl. Task 228) sollten für die drei Formen gemessen werden, vor allem Sechseck (61 Knoten) nach einem Formwechsel. | **nicht gemessen** |

## 3. `ca` im erweiterten Modus

**Herkunft.** `newFaceAnchor()` (`core/facecolor.js:1006`) liefert `registerIndex: (uiMode === 'simple') ? 6 : 0`.
- 6 ist `ia` (`FACE_ANCHOR_SIMPLE_REGISTER`, Task 145, für Leute, die den Atlas nicht kennen).
- 0 ist der erste Eintrag von `FARBORGEL_REGISTER_ORDER` (`core/farborgel-bridge.js:57`). Der Kommentar sagt „as it always was", also kein bewusster Entwurf. `tools/color/test-anchor.js:148` beschreibt ihn als „lightest white start".
- Der Anker startet seit Task 153/154 im neutralen Zustand („-"). Sichtbar wird `ca` an zwei Stellen: in der Registeranzeige (`ui-farbe.js:157-163` zeigt sie auch im neutralen Zustand) und bei der ersten Farbe, sobald der Nutzer einen Farbton wählt.
- Es erreicht Nutzer mit `?mode=advanced`, mit gespeicherter erweiterter Sitzung, mit einer Sitzung ohne `uiMode` (wird als `advanced` gelesen) und Node-Umgebungen ohne `uiMode`. Neubesucher sind `simple` und sehen `ia`.

**Warum hell.** Nach `SCALE` (`color-harmony/ColorHarmonyEngine.js:16`) ist `a` = 0,8913 und `c` = 0,5623. Das Feld `ca` hat 56 % Weiß, 11 % Schwarz und nur 33 % Vollfarbe. `ia` hat 14 % Weiß, 11 % Schwarz und 75 % Vollfarbe. `ca` ist also ein blasses Pastell, `ia` ein kräftiger heller Ton.

**Variante A: einen Default für beide Modi** (`core/facecolor.js`, braucht ausdrückliche Freigabe)
- `newFaceAnchor()` gibt immer `FACE_ANCHOR_SIMPLE_REGISTER` zurück, der `uiMode`-Zweig entfällt.
- Folgen: `tools/color/test-anchor.js` (Zeilen 162, 164 und die Regex in 172) muss nachgezogen werden. Die fünf alten „core unchanged"-Tests (`test-glossary`, `-lage-click`, `-lage2-limits`, `-name-display`, `-ordnung12`) brauchen eine Rückbau-Datei `tools/dev/before-task3xx.js` nach dem Vorbild von `before-task145.js`. Das ist Testinfrastruktur, nicht `core/`.
- Neue erweiterte Sitzungen speichern `registerIndex: 6` statt `0` (Wert, kein neues Feld, K-1 gewahrt). Bestehende Anker bleiben, wie sie sind. Wächter und `output-pins` sind unberührt (frische Seite = `simple` = bereits `ia`, Presets tragen ihren Anker).
- Vorteil: eine Zeile, eine Wahrheit, gleiches Verhalten in beiden Modi. Nachteil: Freigabe für `facecolor.js` nötig, und es ändert die Datei, die auch die Playback-Farben trägt.

**Variante B: nur beim Verlassen des neutralen Zustands** (`ui-farbe.js`, kein `core/`)
- Der Anker bleibt `ca`. Wenn der Nutzer den neutralen Zustand zum ersten Mal verlässt, ohne ihn vorher von einem Farbton aus betreten zu haben (kein `neutralMemo`) und das Register noch 0 ist, wird es auf 6 gesetzt. Zwei Austrittspfade: `leaveNeutralTo` (`ui-farbe.js:~508`) und `applyHarmony` (`ui-farbe.js:391`).
- Nachteil: Die Registeranzeige zeigt im neutralen Zustand weiter „ca". Sie springt später auf „ia". Ein Nutzer, der `ca` im neutralen Zustand bewusst einstellt, wird nicht unterschieden. Zwei Austrittspfade sind fehleranfälliger als eine Konstante.
- Ändert ein geladenes Skript (`ui-farbe.js`), also kollidiert es mit „kein Cache-Bump bis Sync 307b" (siehe 4).

**Empfehlung:** A, nach Freigabe für `core/facecolor.js`. Wenn die Freigabe nicht kommt, B erst nach dem Sync 307b.

## 4. Aufwand, Risiko, Dateiliste

Regeln beachtet: K-1 (kein Versions-Bump), `core/`, `vendor/`, `sketch.js` nur mit Freigabe, Reihenfolge L2, L1, output-pins, Wächter schnell.

| Paket | Dateien | Aufwand | Risiko |
|---|---|---|---|
| **Ordnung 4** | `index.html` (Zeile 499); `tools/grid/test-ordnung-stepper.js` (ein Pin); optional `docs/`-Satz | klein (Änderung wenige Minuten, Beweisläufe: L2 24 min, L1, output-pins, Wächter schnell) | niedrig. Offen: Netz-Baselines und erster Draw (Hexagon) |
| **Farbe A** | `core/facecolor.js` (**Freigabe**); `tools/color/test-anchor.js`; neues `tools/dev/before-task3xx.js` und fünf Testdateien, die es einbinden | klein bis mittel | niedrig bis mittel (Datei ist geschützt) |
| **Farbe B** | `ui-farbe.js`; neuer Test (analog `test-hue-neutral.js`) | mittel | mittel (zwei Austrittspfade) |

**Nicht anfassen:** `core/state.js` (der Anfangswert bleibt 2, damit die Node-Tests ihre Bedeutung behalten), `sketch.js`, `vendor/`, `output-pins.json`, die Wächter-Referenz, alte `baseline-*.json`.

**Cache (Entscheidung nötig).** CN-1 verlangt einen Bump, wenn „a page or a loaded script changes". Die Regel „kein Cache-Bump bis Sync 307b" steht dagegen.
- Ordnung 4 ändert nur `index.html`. Die Seite selbst wird nicht über `?v=` zwischengespeichert, es gibt kein Risiko eines veralteten Skripts. Vorschlag: kein Bump, als dokumentierte Ausnahme im Bericht.
- Farbe A und B ändern ein geladenes Skript (`core/facecolor.js`, `ui-farbe.js`). Ohne Bump kann der Browser die alte Version liefern. Entweder sie warten auf den Bump nach dem Sync 307b, oder die Regel wird für sie aufgehoben. Zwei Tests pinnen den Cache-Namen und seinen Vorgänger.

**Baselines (falls nötig).** Zuerst messen: eine Zelle (1100 fein, erweitert) vor und nach der Änderung im selben Chrome-Durchgang aufnehmen und mit `compare-baseline.js` vergleichen. Gibt es Unterschiede, wird eine **neue** Datei aufgenommen (z. B. `baseline-ordnung4-*.json`, mit `before`-Hinweis). Alte Dateien bleiben unverändert.

**Beweisreihenfolge nach Freigabe:** `tools/proof.sh L2 NNN` → `L1` → `node tools/presets/test-output-pins.js` (ohne `--update`) → `node tools/truchet/waechter.mjs schnell`. Danach `tools/guard.sh BASIS`, um zu zeigen, dass `sketch.js` und `core/` (bei Ordnung 4 und Variante B) unverändert sind. Der Wächter braucht Chrome; ohne Chrome meldet er „ÜBERSPRUNGEN" (Exit 3), das ist kein grünes Ergebnis.

## Entscheidungen, die ich brauche

1. Ordnung 4 für alle Formen einheitlich (Empfehlung) oder je Form (Sechseck 3)?
2. `ca`: Variante A (Freigabe für `core/facecolor.js`) oder B?
3. Cache: Ausnahme von CN-1 für die reine `index.html`-Änderung, und wann der Farb-Teil kommt.
4. Baselines und Laufzeit: Soll ich die zwei Messungen (Netz-„start" und erster Draw) vor der Umsetzung machen?
