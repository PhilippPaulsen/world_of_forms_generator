/**
 * tools/presets/convert-gaps-version.js - task 188 (gap list point 7), message improved by task 190 (F): what convert.js does with an export of ANOTHER formatVersion or a damaged one.
 *   node tools/presets/convert-gaps-version.js        (deliberately not named test-<x>.js: tools/proof.sh collects such files by name into L2/L3, so this file is not part of them; run by hand)
 * History (main b1afd3c3): formatVersion is hard-wired to the number 2 (convert.js); every other value was rejected cleanly with "not an export of formatVersion 2", which did not say what was found.
 * Task 190 (F): the check is unchanged (same condition, same moment, nothing is read wrongly) but every message STARTS with "not an export of formatVersion 2" and names what was found:
 *   "(found: 1)", "(found: \"2\")", "(found: none)", "(found: no export object)", and for a missing part "(meta missing)" / "(geometry missing)".
 * Other small limits seen on the way (unchanged): a missing meta.faceColoring.base has its own message; an unknown meta.shapeType or grid ordnung 99 fails later with a core message.
 * If this test fails: the messages changed again or the core changed (for example after the Truchet merge): read the table before changing the test.
 */
'use strict';
const L = require('./convert-gaps-lib.js');
const exp = L.exportOf(L.buildWorld({ shape: 'square', ordnung: 3, f: 3, mode: 'rotation3', reps: [2, 5] }));
const tryConvert = e => { try { L.C.convertExport(e, { grau: 'alt' }); return 'converted'; } catch (err) { return String(err && err.message || err).split('\n')[0]; } };
const clone = o => JSON.parse(JSON.stringify(o));
const PREFIX = 'not an export of formatVersion 2';
const variants = [
    ['formatVersion 1', e => { e.formatVersion = 1; }, PREFIX + ' (found: 1)'],
    ['formatVersion 3', e => { e.formatVersion = 3; }, PREFIX + ' (found: 3)'],
    ['formatVersion "2" (string)', e => { e.formatVersion = '2'; }, PREFIX + ' (found: "2")'],
    ['formatVersion 2.5', e => { e.formatVersion = 2.5; }, PREFIX + ' (found: 2.5)'],
    ['formatVersion missing', e => { delete e.formatVersion; }, PREFIX + ' (found: none)'],
    ['meta missing', e => { delete e.meta; }, PREFIX + ' (meta missing)'],
    ['geometry missing', e => { delete e.geometry; }, PREFIX + ' (geometry missing)'],
];
const rows = [];
for (const [name, mut, want] of variants) {
    const e = clone(exp); mut(e);
    const m = tryConvert(e);
    rows.push([name, m]);
    L.check(name + ': rejected before any work, the message starts with the stable prefix and names what was found', m === want && m.startsWith(PREFIX), m);
}
for (const [name, v] of [['null', null], ['a string', 'x'], ['an empty object', {}]]) {
    const m = tryConvert(v); rows.push([name, m]);
    const want = v && typeof v === 'object' ? PREFIX + ' (found: none)' : PREFIX + ' (found: no export object)';
    L.check(name + ': rejected with the stable prefix (' + want.slice(PREFIX.length + 1) + ')', m === want, m);
}
{
    const e = clone(exp); delete e.meta.faceColoring; const m = tryConvert(e); rows.push(['meta.faceColoring missing', m]);
    L.check('meta.faceColoring missing: refused with its own message', m === 'export has no meta.faceColoring.base', m);
    const e2 = clone(exp); e2.meta.shapeType = 'pentagon'; const m2 = tryConvert(e2); rows.push(['meta.shapeType unknown ("pentagon")', m2]);
    L.check('unknown shapeType: the conversion does not succeed (message comes from the core, not from convert.js)', m2 !== 'converted', m2.slice(0, 80));
    const e3 = clone(exp); e3.meta.grid = { shape: 'square', ordnung: 99, lage: 1 }; const m3 = tryConvert(e3); rows.push(['meta.grid ordnung 99', m3]);
    L.check('grid ordnung above the ceiling: the conversion does not succeed (core message)', m3 !== 'converted', m3.slice(0, 80));
    const e4 = clone(exp); e4.meta.shapeSizeFactor = 12; const m4 = tryConvert(e4); rows.push(['meta.shapeSizeFactor 12 (above 9)', m4]);
    console.log('info: shapeSizeFactor 12 ->', m4.slice(0, 100));
}
L.table('Point 7: formatVersion and damaged exports through convert.js', ['export', 'result'], rows.map(r => [r[0], String(r[1]).slice(0, 110)]));
L.check('the version check is still hard-wired to the number 2 in convert.js (exp.formatVersion !== 2)', /exp\.formatVersion !== 2/.test(require('fs').readFileSync(require('path').join(__dirname, 'convert.js'), 'utf8')));
L.finish();
