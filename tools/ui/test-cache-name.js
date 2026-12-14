/*
 * tools/ui/test-cache-name.js - task 302: CN-1, the cache name of the three pages, checked ONCE.
 *   1. the real pages;  2. sabotage on the page texts (every case must go red).
 *   node tools/ui/test-cache-name.js
 */
'use strict';
const C = require('./cache-name');
let failures = 0, checks = 0;
const check = (name, ok, detail) => { checks++; if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  [' + detail + ']' : ''}`); };
process.on('uncaughtException', e => { console.log('FAIL  the test run itself crashed: ' + (e && e.stack)); process.exit(1); });

console.log('== 1. the three pages ==');
const real = C.pages(), r = C.inspect(real);
check('the name has the form ^[0-9]{8}[a-z]+$', r.form.ok, r.form.detail);
check('one name in every ?v= of all three pages', r.identical.ok, r.identical.detail);
check('places per page ' + Object.values(C.COUNTS).join(' + ') + ' = ' + Object.values(C.COUNTS).reduce((a, b) => a + b), r.counts.ok, r.counts.detail);
check('the name is larger than the predecessor ' + C.PREDECESSOR, r.larger.ok, r.larger.detail);
check('the predecessor occurs nowhere in the three pages', r.noPredecessor.ok, r.noPredecessor.detail);

console.log('== 2. sabotage (each case must fail the named finding) ==');
const NAME = r.name, copy = () => Object.assign({}, real);
const cases = [
    ['control: untouched pages', p => p, []],
    ['one tag of gallery.html carries another name', p => { p.gallery = p.gallery.replace('?v=' + NAME, '?v=20270999xyz'); return p; }, ['identical', 'counts']],
    ['one place removed from harmony', p => { p.harmony = p.harmony.replace('?v=' + NAME, '?x=' + NAME); return p; }, ['counts']],
    ['one place removed from index.html', p => { p.index = p.index.replace('?v=' + NAME, ''); return p; }, ['counts']],
    ['the name is smaller than the predecessor (all pages)', p => { for (const k of Object.keys(p)) p[k] = p[k].split(NAME).join('20270101aaa'); return p; }, ['larger']],
    ['the predecessor is inserted again', p => { p.gallery = p.gallery.replace('?v=' + NAME, '?v=' + C.PREDECESSOR); return p; }, ['identical', 'counts', 'noPredecessor']],
    ['the name has the wrong form', p => { for (const k of Object.keys(p)) p[k] = p[k].split('?v=' + NAME).join('?v=20270206'); return p; }, ['form', 'identical', 'counts', 'larger']],
];
for (const [label, mutate, expect] of cases) {
    const bad = C.failed(C.inspect(mutate(copy())));
    check(label + (expect.length ? ': red (' + expect.join(', ') + ')' : ': green'), expect.length ? expect.every(k => bad.includes(k)) : bad.length === 0, 'failed: ' + (bad.join(',') || 'none'));
}

console.log(`\n${checks - failures}/${checks} checks passed`);
console.log(failures === 0 ? 'PASS' : 'FAIL');
process.exit(failures === 0 ? 0 : 1);
