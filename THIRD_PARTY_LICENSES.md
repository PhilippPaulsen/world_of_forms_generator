# Third-party licences

The code of this repository is under the MIT licence (`LICENSE`). This file lists the third-party code it ships or loads.
Stand: 2026-12-10 (Task 223). Entries marked **zu prüfen** are not yet backed by a licence text from the package or its official source.

## Shipped in this repository

| Name | Version | Licence | Source / URL | Licence text |
|---|---|---|---|---|
| p5.js | 1.9.0 (`vendor/p5-1.9.0.js`, non-minified `lib/p5.js`) | LGPL-2.1 | https://github.com/processing/p5.js, file from https://cdn.jsdelivr.net/npm/p5@1.9.0/lib/p5.js | `vendor/p5-LICENSE.txt` |

- The licence text `vendor/p5-LICENSE.txt` is byte-identical to `license.txt` in the npm package `p5@1.9.0` (SHA-256 `eb2f25f8…6cb6`, compared on 2026-12-10). npm names the licence `LGPL-2.1`.
- Version, origin and checksum of the library file: `vendor/VERSIONS.md`.
- p5.js is a separate file, modified by one documented line (task 247: the translation download is switched off, see `vendor/VERSIONS.md`), loaded with its own `<script src>` tag in `index.html`, so it can be replaced by another build of the library.

## Loaded at runtime, not in this repository

| Name | Version | Licence | Source / URL | Note |
|---|---|---|---|---|
| p5.js translations | resolved by p5 1.9.0 | part of p5.js (LGPL-2.1) | https://cdn.jsdelivr.net/npm/p5/translations/ | **no longer requested** (task 247, 2026-12-12): the download is switched off in `vendor/p5-1.9.0.js`; p5's console messages stay English |

## Not covered by the MIT licence

- Typeface Suisse Int'l: commercially licensed, not part of this repository and not redistributed (see `README.md`, `assets/fonts/LICENSE-SuisseIntl.md`).

## npm

`package.json` declares no dependencies; `package-lock.json` lists no packages.
