# Auftrag 200 — Item 3, Schritt 3: Größenfeld, Tippwert-Behandlung, Netzprüfung

**Typ K (UI), Prüfstufe L1 + L2, Tests aus Plan 1.3 und 2.4, Baseline-Vergleich 1100/1440, Browser-Test nach Plan 4.5.** Regeln: docs/agent-rules.md. Plan: `_Plaene/Item3-Schritt3-Plan.md` (freigegeben 2026-12-09). Branch: task/200-item3-schritt3 von main `af6c829d` (Merge von 199). Kein Merge, kein Push.

**Entscheidungen (Freigabe 2026-12-09):**
1. Größenfeld A+B: unter 10 zwei Nachkommastellen, ab 10 eine. Das Desktop-Feld ist 3.4ch breit, nur wenn es Nachkommastellen hat und nur außerhalb von `html.ph`. `test-resize-layers.js` (7) nachziehen. `before-task199.js` neu ableiten (Hunk 4); laut abbrechen, wenn die Rückführung nicht exakt ist.
2. `UI.stepper` bekommt ein optionales `shown()`, das nur das Größenfeld der Ebene übergibt. Ohne `shown()` bleibt der Code gleich. Dazu eine Doku-Zeile in `ui.js`. Pins (test-confirm-dialog, test-lage2-limits, test-ordnung12) werden nur angepasst, wenn proof.sh sie zeigt, mit dem Vermerk „pinned against X (was Y)“.
3. Netzsperre nur bei negativem Ergebnis der Prüfung 3.2. Wortlaut DE „Nicht bei aktiver Netzverformung: Knoten und Linien der Ebene würden auseinanderlaufen.“ / EN „Not while a net is active: the layer's nodes and lines would drift apart.“ Ein gemischtes Ergebnis wird nur berichtet.

**Rahmen:** kein Cache-Wechsel (Schritt 4); `output-pins.json` unverändert; `test-phone-config.js` nicht anfassen.

**Browser-Test (Plan 4.5):**
- Desktop 1280: Ausrichten, Export → Import, Größe 3 → 4, Truchet plus eine zusätzliche ausgerichtete Ebene, EN, Konsole leer. Ausdrücklich bestätigen: Beim Ausrichten rückt eine Gruppe nach Reihe 2, die Seitenhöhe bleibt 928.
- Phone 375×667 und 390×844: scrollHeight vor und nach dem Ausrichten; die Reihe Versatz | Versatz | Angleichen ohne Umbruch.
