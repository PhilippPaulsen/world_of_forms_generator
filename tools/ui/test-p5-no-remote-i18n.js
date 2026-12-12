// Guard (task 247): vendor/p5-1.9.0.js differs from upstream p5@1.9.0 by exactly ONE line, and that line switches off the
// translation download of p5's friendly-error system (the i18next backend that asked cdn.jsdelivr.net for es/ko/zh/hi).
//   node tools/ui/test-p5-no-remote-i18n.js
//   P5_FILE=<path> overrides the file (self-test of the guard). Source text only; no browser, no network.
// The upstream file is rebuilt by undoing the patch; its SHA-256 must equal the upstream one in vendor/VERSIONS.md.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..', '..');
const FILE = process.env.P5_FILE || path.join(ROOT, 'vendor', 'p5-1.9.0.js');
const VERSIONS = fs.readFileSync(path.join(ROOT, 'vendor', 'VERSIONS.md'), 'utf8');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  [' + detail + ']' : ''}`); };

const UPSTREAM_SHA = '0b2a70cc0b8cbd7f24e38c2d0cbe94bca986bc7217774158e27cdc30b0447ed7';   // p5@1.9.0 lib/p5.js (jsDelivr = npm tarball)
const ORIGINAL = '} else if (languages.includes(language)) {';
const PATCHED = '} else if (false && languages.includes(language)) { // WoF task 247: never fetch translations from a CDN';
const buf = fs.readFileSync(FILE), text = buf.toString('utf8');
const lines = text.split('\n');

console.log('== the patch is one line against upstream ==');
const hits = lines.map((l, i) => l.trim() === PATCHED ? i : -1).filter(i => i >= 0);
check('the patched line occurs exactly once', hits.length === 1, hits.length + ' hits');
check('the original (unpatched) condition does not occur any more', !text.includes(ORIGINAL));
const restored = lines.slice();
if (hits.length === 1) restored[hits[0]] = restored[hits[0]].replace(PATCHED, ORIGINAL);
const restoredSha = sha(Buffer.from(restored.join('\n'), 'utf8'));
check('undoing that one line gives the upstream p5@1.9.0 file (SHA-256 ' + UPSTREAM_SHA.slice(0, 8) + '...)', restoredSha === UPSTREAM_SHA, restoredSha.slice(0, 12));
check('vendor/VERSIONS.md names the upstream SHA-256 and the SHA-256 of the file as it is', VERSIONS.includes(UPSTREAM_SHA) && VERSIONS.includes(sha(buf)), sha(buf).slice(0, 12));
check('vendor/VERSIONS.md documents the patch (task 247)', /Local patch \(task 247/.test(VERSIONS));

console.log('== no path leads to the network ==');
const start = text.indexOf('var FetchResources'), end = text.indexOf("FetchResources.type = 'backend'");
const body = text.slice(start, end);
check('the i18next backend (FetchResources) was found', start > 0 && end > start && body.length > 500);
const callers = (body.match(/this\.loadUrl\(/g) || []).length;
check('loadUrl (the only fetch of the backend) has exactly one caller', callers === 1, callers + ' callers');
const before = body.slice(0, body.indexOf('this.loadUrl('));
const lastElseIf = before.lastIndexOf('else if (');
check('that caller sits in the patched branch (the nearest "else if" above it is the "false &&" one)', lastElseIf > 0 && before.slice(lastElseIf).startsWith('else if (false && languages.includes(language))'));
const reads = body.slice(body.indexOf("key: 'read'"), body.indexOf("key: 'loadUrl'"));
check('read() answers the fallback language from the bundled strings and every other language with callback("Not found", false)', /callback\(null, fallbackResources\[language\]\[namespace\]\)/.test(reads) && /callback\('Not found', false\)/.test(reads));
// p5's other fetch( calls (loadJSON, httpDo, core-js polyfills) run only when a sketch asks for a file; the start-up path is the backend above.
const fetches = (body.match(/\bfetch\(/g) || []).length;
check('inside the backend the only fetch( is the one in fetchWithTimeout', fetches === 1 && /Promise\.race\(\[fetch\(url, options\)/.test(body), fetches + ' fetch(');
check('fetchWithTimeout is defined once and called once (from loadUrl)', (text.match(/function fetchWithTimeout\(/g) || []).length === 1 && (text.match(/this\.fetchWithTimeout\(/g) || []).length === 1);
const urls = [...new Set(text.match(/['"`]https?:\/\/cdn[^'"`]*['"`]/g) || [])];
check('the only CDN URL string left in the file is the (now unreachable) loadPath', urls.length === 1 && /jsdelivr\.net\/npm\/p5\/translations\//.test(urls[0]), urls.join(' '));

console.log(`\n${checks - failures}/${checks} checks passed`);
process.exit(failures ? 1 : 0);
