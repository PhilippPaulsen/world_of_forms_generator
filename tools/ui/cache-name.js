/*
 * tools/ui/cache-name.js - task 302: the ONE place of the cache name (CN-1) in the test code.
 *
 * A bump of the ?v= name touches this file (PREDECESSOR, COUNTS only if tags were added or removed)
 * and the three pages; no other test holds a name or a count.
 *   1. PREDECESSOR = the name the pages carried before the last bump (older names are not checked).
 *   2. COUNTS      = the number of ?v=<name> places per page.
 *   3. node tools/ui/test-cache-name.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');

const PREDECESSOR = '20270207act';
const COUNTS = { index: 61, gallery: 18, harmony: 21 };   // task 327: +1 on index.html (the LightnessMatch.mjs module script)
const FILES = { index: 'index.html', gallery: 'gallery.html', harmony: 'color-harmony/ui/index.html' };
const PATTERN = /^[0-9]{8}[a-z]+$/;
const TAG = /\?v=([0-9]{8}[a-z]+)/g;

const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const pages = () => ({ index: read(FILES.index), gallery: read(FILES.gallery), harmony: read(FILES.harmony) });
const names = text => [...text.matchAll(TAG)].map(m => m[1]);

// the current name: the first date-form ?v= of index.html ('' when there is none)
const current = (p = pages()) => names(p.index)[0] || '';

// every finding on page texts {index, gallery, harmony}; { ok, detail } each, pure (no file access)
function inspect(p = pages()) {
    const name = current(p), keys = Object.keys(COUNTS);
    const all = keys.map(k => names(p[k]));
    const count = keys.map(k => (p[k].match(new RegExp('\\?v=' + name.replace(/[^0-9a-z]/g, ''), 'g')) || []).length);
    const distinct = [...new Set([].concat(...all))];
    return {
        name,
        form: { ok: PATTERN.test(name), detail: name },
        identical: { ok: distinct.length === 1 && all.every(a => a.length > 0), detail: distinct.join(',') },
        counts: { ok: count.join() === keys.map(k => COUNTS[k]).join(), detail: count.join() + ' (expected ' + keys.map(k => COUNTS[k]).join() + ')' },
        larger: { ok: PATTERN.test(name) && name > PREDECESSOR, detail: name + ' > ' + PREDECESSOR },
        noPredecessor: { ok: !keys.some(k => p[k].includes(PREDECESSOR)), detail: PREDECESSOR + ': ' + keys.map(k => p[k].split(PREDECESSOR).length - 1).join() },
    };
}
const failed = r => Object.keys(r).filter(k => k !== 'name' && !r[k].ok);

module.exports = { PREDECESSOR, COUNTS, FILES, PATTERN, ROOT, pages, current, inspect, failed };
