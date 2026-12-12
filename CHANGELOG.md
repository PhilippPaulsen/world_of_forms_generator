# Changelog

All notable changes to the World of Forms generator. Format after [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow `vMAJOR.MINOR.PATCH`. The detail per task is in `reports/NNN.md` and `ROADMAP.md`.

## [Unreleased]

### Added
- Paste a form name as a new layer (task 295, P3e-1): the paste listener of `ui-open-file.js` takes a main-group form name from the clipboard text (`3q1_4s_21a_32g`, one ending .png/.json/.svg tolerated, at most 512 characters, head filter; anything else is ordinary pasting and untouched; not in a field, not with a dialog open, not while "Öffnen" is busy) and adds it as a new layer through `applyCatalogPatternToNewLayer` (no change to `sketch.js` or `core/`). The studio limit (`validateGridSpec` with `enforceMax`) is checked BEFORE `sigParseFile` (`99q1_4s_21a` would not return). Messages `form.*` (de/en), undo as an action of the notice (`paste-form`): at once when the layer is unchanged, after a question when it was changed or is a timeline keyframe, gone when it was removed. Pure rotation forms are refused for now (`form.err.rotation`). New test `tools/ui/test-paste-form.js`; cache name `20270203form`.
- Download dialog (task 291): the explanations are folded behind "?" buttons (`.export-more`, 44 px, `aria-expanded`, `aria-controls`, `title` = `aria-label`; no `<details>`, Escape still closes the whole dialog): the session hint (`export.session.note`, no short line) and the success lines of "Name aus Muster" (display name, file name, scope). `#export-signature-note` now shows only the reason of a locked button or the stale hint and carries `data-state` (`locked`/`ok`, set by `render()`); the "?" is hidden while locked. "Name aus Muster" sits right in the label row, the field keeps the full width. The animation title is not displayed any more (`#export-anim` is a `role="group"` named by it). "Export as…" and "Close" are translated (`export.title`, `export.close`; the dialog's `aria-label` follows the language, `ui.js` unchanged). New keys `export.session.more`, `export.sig.more`. No change to `sketch.js` or `core/`. New cache name `20270202hint`. Tests: new `test-export-hints.js` (22), `test-export-signature.js` (42), `test-export-tabs.js`, `test-export-session.js`, `test-open-file.js`.
- Download dialog (task 290): the tabs "Bild | Image" and "Animation" (`#export-tabs`, a segmented control under the name row; `role="tablist"`/`tab`/`tabpanel`, arrow keys, Home, End, one tab stop). Image holds the metadata and session switches and PNG/JSON/SVG, Animation holds `#export-anim` (unchanged; `sketch.js` still alone sets its `hidden`, `ui-export.js` only reads it). The bar exists only with a timeline (animation block shown) and not in Einfach; first tab is Image, the last choice is kept for this page only (not in the session, not in localStorage); while an animation export runs, Image is `aria-disabled` with a reason. A dialog now never exceeds the window height (`max-height` + own scrolling for every `.dialog-content`, outside `html.ph`): on 1280 x 800 the Download dialog was 1019 px high and began above the window. New keys `export.tabs.label`, `export.tab.image`, `export.tab.anim`, `export.tab.busy` (de/en). No change to `sketch.js` or `core/`. New cache name `20270201tabs`. Tests: new `test-export-tabs.js` (50), `test-mode-markup.js` (34 marked elements), `test-export-meta.js`, `test-export-session.js`, `test-open-file.js` (cache name).
- Timeline position in the PNG (task 286, P3d-3): with "Sitzung ins PNG einbetten" on and a timeline present, `export-meta.js` writes a second tiny `iTXt` chunk `WorldOfForms.view` (flag 0, `{"v":1,"timelineMs":n}`, `n` = `timeline.elapsedMs` at the click, kept inside 0..total) right behind the session chunk; without a timeline or with the switch off the file is byte for byte the one of `77ebbc15`. `ui-session-open.js` returns `view` (`{ timelineMs }` or `null`) and `warnings` (`'view-invalid'`); a missing or invalid chunk (CRC, flag, JSON, `v`, not finite, outside 0..total of the loaded timeline, no timeline) is never an error. `ui-open-file.js` sets `timeline.elapsedMs` after a successful apply, the timeline stays stopped, and runs the `timeline` and `finish` hooks of `window.sessionUi`. Undo comes back at position 0 (the text snapshot holds no clock). No schema change, no change to `sketch.js` or `core/`. New cache name `20270201chunk`. Tests: `test-export-session.js` (59), `test-ui-session-open.js` (147), `test-open-file.js` (151).
- Open a session from a PNG (task 283, P3d-2): `ui-open-file.js` and the button "Sitzung aus Bild öffnen" in the rail "Mehr" (advanced mode only, icon with `aria-label`, a hidden `<input type="file" accept="image/png">`); a file drop on the whole page (only with `Files`, hint on the canvas) and a paste of a PNG file (not into a field, not with a dialog open) work in both modes and run through the same function, one load at a time. Order: size, bytes, `sessionOpenRead`, `planSessionRestore`, the old state as session text, the question "Sitzung aus Bild laden?" (always, via `timelineConfirm`: layers, timeline yes/no, shape; "Rückgängig gilt bis zum Neuladen der Seite"), then `applySessionSnapshot`. The interface mode and the name field of the person stay; the autosave session is never filed in the quarantine by this path (its `onFailure` only warns); `resyncFailed` flushes the writer and reloads once. After a load the notice "Sitzung geladen." carries the action "Rückgängig" (one step, in memory, lost by a reload; a second question when the work changed since). Messages `open.*` (de/en) for every reader and plan code, as plain text, never the file name. `UI.notify` takes the additive option `action: { label, onClick }`; `timelineConfirm` takes the additive `onCancel`. `ui-session-open.js` is loaded by `index.html` (after `core/session.js` and `core/truchet.js`). New cache name `20270130open`. Tests `tools/ui/test-open-file.js` (137), `test-notify-action.js` (17); `test-mode-markup` counts 33 marked elements. No change to `sketch.js` or `core/`.
- `ui-session-open.js` (task 269, P3d-1): the pure reader for a session inside a PNG (`iTXt` `WorldOfForms.session`, flag 0 or 1): size limit, JSON-file and PNG checks, chunk heads, CRC of the chosen chunk, `DecompressionStream` with an output limit (a decompression bomb is stopped after 6 MiB), then `parseSession`. Returns the validated snapshot or a failure code. No page loads it yet (the loading dialog comes with P3d-2); tests in `tools/ui/test-ui-session-open.js`.
- Download dialog: the switch "Sitzung ins PNG einbetten (wieder ladbar)" (Embed session in PNG, advanced mode only, default off, not saved). The PNG then carries the whole session as one `iTXt` chunk `WorldOfForms.session` (zlib; uncompressed where `CompressionStream` is missing), `savedAt` 0, no `exportName`, taken at the click; over the session size cap or on an error the PNG is written without it and a note says so. Loading it again is P3d. `export-meta.js`, no schema change. (Task 266)
- Interface mode "Einfach / Erweitert" (Simple / Advanced): a switch in the header, `?mode=simple|advanced`, saved in the session (`settings.uiMode`, no schema bump). New visitors start Simple; saved sessions without the field read Advanced. Controls are only hidden, never removed; a dot on "Erweitert" says when a setting is on that the simple view hides. (Task 133)
- `LICENSE` (MIT, 2025-2026, Philipp Paulsen) with the exceptions for `assets/fonts/` (SuisseIntl, proprietary webfont licence) and `vendor/p5-1.9.0.js` (LGPL-2.1). A placeholder `assets/fonts/LICENSE-SuisseIntl.md` awaits the licence proof. (Task 129)
- `vendor/VERSIONS.md`: version, source and SHA-256 of the bundled p5.js. (Task 129)

### Changed
- p5 translation download switched off (task 247): one line in `vendor/p5-1.9.0.js` (`FetchResources.read`) so that browsers set to es/ko/zh/hi no longer request `cdn.jsdelivr.net` and p5 no longer waits for it at start-up; p5's console messages stay English. Patch, reason and SHA-256 in `vendor/VERSIONS.md`; new guard `tools/ui/test-p5-no-remote-i18n.js`.
- Typeface: Suisse Int'l is no longer in the repository (commercial licence, no redistribution in public repos). `style.css` and `color-harmony/ui/tokens.css` declare the faces with URLs under `https://bachmann-paulsen.de/fonts/` (Book, Semibold; Farborgel also Bold and Book Italic), `--font-ui` falls back to `"SuisseIntl Fallback"`, `system-ui`, Helvetica Neue, Arial. Locally and in forks the fallback appears (plus an expected CORS message in the console); on the website Suisse is loaded externally. The six font files were removed from the working tree, `.gitignore` blocks them, `tools/ui/test-no-suisse-fonts.js` guards it. Shared `?v=` marker 20270107font. (Task 130)
- p5.js 1.9.0 (the same non-minified build as before) is served from `vendor/p5-1.9.0.js`, no longer from jsDelivr. `tools/ui/test-p5-names.js` reads the local tag. (Task 129)
- Shared `?v=` marker 20270106rela in `index.html`, `gallery.html`, `color-harmony/ui/index.html`. (Task 129)

### Removed
- `assets/fonts/SuisseIntl-*.woff2` and `color-harmony/ui/assets/fonts/SuisseIntl-*.woff2` (6 files). The git history still contains them until it is rewritten (separate task). (Task 130)
- The Google Fonts request for Material Icons and its unused CSS rule (`.icon-btn .material-icons`); the UI icons are inline SVG. No layout change (before/after screenshots in `reports/129-bilder/`). (Task 129)

## Status as of 2026-11-25 (retrospective, grouped by task; state `39fcaa94`, Task 128)

### Möbius net 3C and net families (Tasks 119-128)
- Projective net (Netzart 3C) for square, triangle and hexagon (full format); net-type stepper; net-family name in the readout; first-ground visibility; plan for the half format (121-128).

### Animation export (Tasks 114-117)
- Timeline and spatial morph as ZIP of PNG frames and of SVG frames (`core/anim-export.js`).

### Net Field and even sizes (Tasks 086-113)
- Field net for square, triangle and hexagon at every size 3..9; face fills on a Field; hexagon layers on the base grid (086-113).
- Face fixes: collinear splitting, draw order of fills, shadow-line rule, concentric colour correspondence (095, 098, 100, 103).

### Non-square area, size, colour mapping (Tasks 073-084)
- Area X x Y within 1:3 with form-true side lengths; resize keeps lines, layers, timeline and colours (re-keyed); session, URL (`size=XxY`) and export carry it.

### Pattern grid, naming, transport v2 (Tasks 052-072)
- GridSpec, position 2 (Lage 2), systematic pattern names and glossary, session v2 (autosave), transport v2 (URL and paste), catalog v2.

### Internationalisation (Tasks 041-050)
- German/English UI (`ui-i18n.js`), `?lang=`, terminology alignment.

### Spatial morph, colours and SVG (Tasks 006-040)
- Spatial morph with faces, colours (playback and spatial), line switch (Task 024), SVG export of the morph, d3 filter, tile reuse, performance measurements.

### Test infrastructure (Tasks 001-002)
- `tools/proof.sh L0-L3`, proof output cache, `reports/` per task.

### Earlier (before the task numbering; see `ROADMAP.md`)
- Generator core, symmetry, curves, face detection and colouring, layers, timeline, net warp, UI rework and phone layout, Farborgel colour-harmony integration. Tags `pre-ui-rework` ... `pre-morph` mark the merges.
