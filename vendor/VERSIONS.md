# vendor/ - third-party code served from this repository

| File | Version | Licence | SHA-256 |
|---|---|---|---|
| `p5-1.9.0.js` | p5.js 1.9.0 (28 Nov 2023), the NON-minified `lib/p5.js` | LGPL-2.1 (`p5-LICENSE.txt`) | `e5470de04422c58adc49749cf0390cfb41f6d8a731774963d3d98f2a1a398abe` (patched, see below; upstream `0b2a70cc0b8cbd7f24e38c2d0cbe94bca986bc7217774158e27cdc30b0447ed7`) |

- Source: `https://cdn.jsdelivr.net/npm/p5@1.9.0/lib/p5.js`; before the patch below the same bytes as `lib/p5.js` in the npm tarball `p5@1.9.0` (both SHA-256 compared on 2026-11-25; upstream SHA-256 `0b2a70cc0b8cbd7f24e38c2d0cbe94bca986bc7217774158e27cdc30b0447ed7`).
- Check: `shasum -a 256 vendor/p5-1.9.0.js`
- The non-minified build is kept on purpose: its friendly-error reader is what `tools/ui/test-p5-names.js` mirrors. Do not swap the version or the build without regenerating `tools/ui/p5-names-1.9.0.json` (see `docs/agent-rules.md`).

## Local patch (task 247, 2026-12-12) - the only change to this file

- **What:** one line in `FetchResources.read` (the i18next backend of p5's friendly-error system), `} else if (languages.includes(language)) {` became `} else if (false && languages.includes(language)) { // WoF task 247: never fetch translations from a CDN`. No other byte differs from upstream.
- **Why:** for browsers whose language is `es`, `ko`, `zh` or `hi`, p5 requested `https://cdn.jsdelivr.net/npm/p5/translations/<lng>/translation.json` at start-up (a third-party connection; p5 also held its start until the answer or a 2 s timeout). The translations only localise p5's console messages for developers. Now every language except English takes the existing "Not found" branch and p5 falls back to English, exactly as it already did for German. No request leaves the page; no start-up wait.
- **Licence:** LGPL-2.1 stays (`p5-LICENSE.txt` unchanged); the modification is marked in the source line and documented here.
- **Check:** `shasum -a 256 vendor/p5-1.9.0.js` gives `e5470de04422c58adc49749cf0390cfb41f6d8a731774963d3d98f2a1a398abe`; `node tools/ui/test-p5-no-remote-i18n.js` limits the difference to upstream to that one line.
- **When updating p5:** take the new upstream file and re-apply the patch (or check that the new version no longer fetches translations).
