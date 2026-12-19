# Agent rules

The standing rules for every session in this repo, once. Detail and history: `docs/claude-context.md`.

## Working
- Analysis before action: read and cite files/lines first, show the plan, then work; verify before committing.
- One topic per commit; no push unless asked (GitHub Pages publishes on push).
- Feature work happens here, never in `die-welt-der-formen/p5_prototype/` (a manual copy target).
- Dependencies point one way: `sketch.js` -> `core/*`, never back. `core/` stays p5-free where it is today.
- Plain global `<script>` tags, no ES modules for the p5 files (global mode needs `setup`/`draw` on `window`).
- Use the terms of `docs/terminology.md`; no ad-hoc translations.

## Proof
- At the start: if HEAD equals the commit in `reports/last-green.json`, the run before the change is skipped.
- Before a commit: the level the task names (`tools/proof.sh Lx NNN`), not automatically the full suite.
- L3 (the full suite, about 32 minutes (1948 s, 219 files), measured in task 219) only when the task names L3. L2 (about 24 minutes, 1462 s, 214 files)
  skips the three slow face/inherit suites, which guard `core/faces.js` and `core/facecolor.js`, and the two
  Truchet detector tests (`detektor-abschluss`, `detektor-mitten`, about 50 s together).
- `proof.sh` prints only FAILED lines, the protected counts, `files` and `overall`; the line per file is in
  `reports/logs/NNN-summary.txt`, `VERBOSE=1` prints it. A PASS at L2 / L3 on a clean tree writes
  `reports/last-green.json` (local, ignored).
- `tools/proof.sh L1 NNN`: `test-p5-names.js` and the two protected netwarp tests (61 and 57, each alone).
- `tools/guard.sh BASIS` when a task says `sketch.js` and `core/` stay unchanged.
- Whether a task leaves `sketch.js` / `core/` untouched is checked at task time with `tools/guard.sh BASIS`
  (BASIS = the task's merge base) and named in the report; a permanent test never pins the scope of one task
  (task 219: such a check in `tools/ui/test-confirm-dialog.js` had to be re-pinned after every approved change).
- A new test is a `tools/<dir>/test-*.js` that exits non-zero on failure; the glob picks it up.
  Truchet tests are `tools/truchet/*.test.cjs` (`node:test`); `proof.sh` runs them with `node --test` and counts
  the TAP `# pass` / `# fail` lines (task 219).
- Clean-export check before a merge or when a page or script tag changes (`git archive HEAD`, serve, check
  `index.html`, `gallery.html`, `color-harmony/ui/index.html`).

## Code traps
- Bump `?v=` on every local-script change, in `index.html`, `gallery.html` and `color-harmony/ui/index.html`
  together; a new ES module needs an import-map entry (`tools/color/test-esm-cachebust.js`). The same `?v=`
  may be served stale in the browser: bump before trusting a load.
- No `/* */` inside `setup()` or `draw()`, no variable named like a p5 member there (`test-p5-names.js`).
- Phone CSS: every rule of the phone block sits in `@media (max-width: 767px)` and starts with `html.ph`;
  nothing above it mentions `html.ph` or `.ph-`. A new `html.ph` rule needs its surface twin or a listing
  as phone-only (`tools/ui/test-phone-config.js`).
- Phone views re-parent existing elements (never clone) and forward ONE click to hidden models; German as
  authored, English only in `ui-i18n.js`.
- Baseline files `tools/ui/baseline-*.json` are history once superseded: never edit them, record a new one
  (`docs/baselines.md`).

## Image comparison across a reload (task 250)
- Measurement trap, not an app bug: Chrome switches a canvas from GPU to software rasterising after repeated
  `getImageData` reads; the anti-aliased line edges differ (about 4 to 5 % of the pixels in Truchet pictures).
- Compare pictures before and after a reload or a state change only through `toDataURL` plus a helper canvas
  `getContext('2d', { willReadFrequently: true })`, or read and warm both sides equally often. Never compare a
  "before" taken after many `getImageData` calls with a fresh "after".
- Evidence and script: `Berichte-Truchet/250-reload-abweichung-analyse.md` (the report of task 250) and
  `reports/250-bilder/reload-abweichung.browser.js` (branch `task/250-reload-abweichung`, not on `main`;
  copy in `Berichte-Truchet/250-bilder/`).
- Addition to LEHRE-1: a pixel difference above about 1 % with otherwise equal drawing commands is checked for
  this effect first (count or hash the command sequence of two draws).

## Named rules (tasks 217 to 312)
- **CN-1 (cache name):** one cache name `?v=YYYYMMDD` plus letters only (for example `20270204dreh`) in `index.html`, `gallery.html` and `color-harmony/ui/index.html` together, always **greater** than the previous one. It comes from this repo only; the Studio copy takes it through the sync. The name stands in the test code only in `tools/ui/cache-name.js` (`PREDECESSOR`, `COUNTS`), checked by `tools/ui/test-cache-name.js`; five tests (`test-export-session`, `-signature`, `-tabs`, `-xmp`, `test-open-file`) read it from there. A bump changes `cache-name.js` (`PREDECESSOR`, `COUNTS` only if tags were added or removed) and the three pages. Bump only when a page or a loaded script changes; a documentation-only change leaves it.
- **K-1 (no version bump in the session and export format):** `SESSION_SCHEMA_VERSION` and `formatVersion` stay. New content is only optional fields; a session or export without them stays byte-identical, and `tools/presets/test-output-pins.js` stays green without `--update`.
- **D7 (no book images):** images and recordings from Hinterreiter's book (scans, photos, figures, redrawings that show the figures recognizably) do not belong in a public repo or on the website. Own analyses and verbatim quotations are fine. `reports/quellenlesung/` (text) stays as it is. `docs/quellen/` and `quellen103-backup/` stay local and are never committed; today this is only enforced by `.git/info/exclude` of one clone, so check before every `git add` that no image from them is staged.
- **MT-1 / LEHRE-1 (picture comparison):** compare pictures before and after a reload or a state change only as `toDataURL` plus a helper canvas (section "Image comparison across a reload"), never with a "before" taken after many `getImageData` calls.
- **Time-limit tests:** a test with a time limit that fails once on a slow machine is run again (alone, on a quiet machine), not repaired; change the limit only on a task that says so.
- **Pushing:** Philipp pushes, by an explicit refspec (`<source>:<target>`), never a bare `git push`; no tags, no force. Worktree and branch are cleaned up after the push.

## Truchet guards (task 254)
- `node tools/truchet/waechter.mjs schnell|voll` checks the Truchet corpus (guard 1, 63 cases) and session/export
  (guard 3, 15 cases) by SHA-256 against `tools/truchet/waechter-referenz-001.json` (plan: `Berichte-Truchet/253-waechter-plan.md`).
  Without Chrome it prints "ÜBERSPRUNGEN" and exits 3: that is never a green result.
- Never change a reference automatically. There is no `--update`; `waechter.mjs aufnahme` writes only to `reports/`.
  A new reference (`waechter-referenz-NNN.json` plus `.sha256`, never an edit of an old one) is adopted only on an
  explicit task, with a reason and a list of every case that differs from the old one.
- A red guard is a finding to report, not something to repair by re-recording. Picture hashes are bound to machine,
  Chrome version and rasteriser; compare pictures only as `toDataURL` hashes (previous section).

## Reports
- A task `tasks/NNN-*.md` ends with `reports/NNN.md`: status, commit, `git diff --stat`, proof output,
  deviations. Raw logs stay in `reports/logs/` (not committed).
