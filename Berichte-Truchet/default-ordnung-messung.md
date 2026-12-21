# Messung vor Stufe 1 (Default-Ordnung 4): Befund, Stopp

Baum: `origin/main` `3d7118b7`, Worktree `wt-328` (Branch `task/328-default-ordnung`). Verglichen: Basis (`git archive HEAD`) gegen denselben Baum mit nur `index.html:499` `value="4"`. Skript: `default-ordnung-messung.cjs` (Chrome headless über `tools/dev/chrome-harness.cjs`, 1200 px, fein, `measure-layout.js` mit `measureLayout({raw:true})`). Angelegt: nichts committet; die `index.html`-Änderung ist wieder zurückgenommen.

## Netz-Baselines (frische Seite)
- Zellen: erweitert und einfach, Tabs form, netz, farbe, je eine frische Seite (Speicher geleert).
- **`start`-Schnappschuss: 0 Abweichungen in allen sechs Zellen**, auch im Tab Netz.
- Kontrolle Basis gegen Basis: 0 Abweichungen, die Messung ist deterministisch.
- **Aber 70 Rechteck-Abweichungen in Szenario-Zuständen** (nicht im `start`), je Modus gleich:
  - `square_sin_field` (`more_netz_sin_tiled_focus`, `more_netz_geo_tiled`, `more_netz_geo_single`): `#net-macro-row` und seine zwei Buttons sind bei Ordnung 4 sichtbar (vorher `null`), `#more-netz` wird 44 px höher (455 → 499), `#net-geo-row`, `#net-readout` u. a. rutschen 44 px nach unten.
  - `timeline_list` (Form und Farbe): `#timeline-group` 292 → 336 px, `.ph-tl-listcount` 116 → 135 px breit, `docHeight` +44.
  - `face_trails/trails_fill_on`: `#ph-trail-stepper` 235 → 228 px breit.
- Ursache: die Szenarien bauen ihre Zustände auf dem Default-Gitter auf (Ordnung 2). Bei Ordnung 4 erscheinen Elemente, die bei 2 versteckt oder kürzer sind. Das ist eine echte Änderung der Oberfläche in diesen Zuständen, kein Rauschen.

## Erster Draw (5 Läufe je Baum, ms)
| | Basis | Ordnung 4 |
|---|---|---|
| Quadrat nach Formwechsel | 3 bis 4 | 4 bis 5 |
| Sechseck nach Formwechsel | 6 bis 7 | 15 bis 19 |
| Dreieck nach Formwechsel | 4 bis 6 | 3 bis 5 |
| Seitenstart bis erster Frame | 0,83 bis 0,95 s | 0,84 bis 1,09 s |

Sechseck rund dreimal langsamer, aber weit unter 1 s. Der Seitenstart liegt in der Streuung (bis 1,09 s einmal, Basis bis 0,96 s; das ist Laden und Parsen, nicht der Draw).

## Folge
Regel 5 der Freigabe: bei Baseline-Abweichung stoppen und berichten. Der Draw ist unkritisch, die Baselines weichen in 70 Rechtecken ab. Nichts committet.
